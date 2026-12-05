import { fileURLToPath } from "node:url";
import {
  App,
  aws_certificatemanager as acm,
  aws_ecr_assets as assets,
  CfnOutput,
  CfnParameter,
  Duration,
  aws_ec2 as ec2,
  aws_ecs as ecs,
  aws_efs as efs,
  aws_elasticloadbalancingv2 as elb,
  aws_iam as iam,
  aws_logs as logs,
  aws_ecs_patterns as patterns,
  RemovalPolicy,
  aws_rds as rds,
  Stack,
  aws_s3 as s3,
  aws_secretsmanager as secrets,
} from "aws-cdk-lib";

const app = new App({ outdir: process.env.CDK_OUTDIR ?? "cdk.out" });
const stack = new Stack(app, "MeridianReviewer");
const hostname = new CfnParameter(stack, "ReviewerHostname", {
  type: "String",
});
const certificateArn = new CfnParameter(stack, "CertificateArn", {
  type: "String",
});
const certificate = acm.Certificate.fromCertificateArn(
  stack,
  "Certificate",
  certificateArn.valueAsString,
);
const vpc = new ec2.Vpc(stack, "Vpc", {
  maxAzs: 2,
  natGateways: 0,
  subnetConfiguration: [{ name: "Public", subnetType: ec2.SubnetType.PUBLIC }],
});
const cluster = new ecs.Cluster(stack, "Cluster", { vpc });
const fileSystem = new efs.FileSystem(stack, "Evidence", {
  vpc,
  encrypted: true,
  enableAutomaticBackups: false,
  removalPolicy: RemovalPolicy.DESTROY,
});
const accessPoint = fileSystem.addAccessPoint("EvidenceWriter", {
  path: "/meridian",
  createAcl: { ownerUid: "1000", ownerGid: "1000", permissions: "700" },
  posixUser: { uid: "1000", gid: "1000" },
});
const password = new secrets.Secret(stack, "ReviewerPassword", {
  removalPolicy: RemovalPolicy.DESTROY,
  generateSecretString: { passwordLength: 40, excludePunctuation: true },
});
const task = new ecs.FargateTaskDefinition(stack, "Task", {
  cpu: 2048,
  memoryLimitMiB: 8192,
  runtimePlatform: { cpuArchitecture: ecs.CpuArchitecture.ARM64 },
});
task.addVolume({
  name: "evidence",
  efsVolumeConfiguration: {
    fileSystemId: fileSystem.fileSystemId,
    transitEncryption: "ENABLED",
    authorizationConfig: {
      accessPointId: accessPoint.accessPointId,
      iam: "ENABLED",
    },
  },
});
task.addToTaskRolePolicy(
  new iam.PolicyStatement({
    actions: ["elasticfilesystem:ClientMount", "elasticfilesystem:ClientWrite"],
    resources: [fileSystem.fileSystemArn],
    conditions: {
      StringEquals: {
        "elasticfilesystem:AccessPointArn": accessPoint.accessPointArn,
      },
    },
  }),
);
const logGroup = new logs.LogGroup(stack, "Logs", {
  retention: logs.RetentionDays.ONE_DAY,
  removalPolicy: RemovalPolicy.DESTROY,
});
const datasets = new s3.Bucket(stack, "Datasets", {
  blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
  encryption: s3.BucketEncryption.S3_MANAGED,
  enforceSSL: true,
  versioned: true,
  autoDeleteObjects: true,
  removalPolicy: RemovalPolicy.DESTROY,
  lifecycleRules: [{ abortIncompleteMultipartUploadAfter: Duration.days(7) }],
  cors: [
    {
      allowedOrigins: [
        `https://${hostname.valueAsString}`,
        "http://127.0.0.1:4173",
      ],
      allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET],
      allowedHeaders: ["*"],
    },
  ],
});
// The bucket cleanup provider uses a low-level Lambda without a log group.
const cleanupHandler = stack.node
  .findChild("Custom::S3AutoDeleteObjectsCustomResourceProvider")
  .node.findChild("Handler");
cleanupHandler.addPropertyOverride(
  "LoggingConfig.LogGroup",
  logGroup.logGroupName,
);
const database = new rds.DatabaseInstance(stack, "TrainingDatabase", {
  vpc,
  // Reuse the deployed subnets without renumbering either ECS or EFS.
  vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
  publiclyAccessible: false,
  engine: rds.DatabaseInstanceEngine.postgres({
    version: rds.PostgresEngineVersion.VER_16,
  }),
  instanceType: ec2.InstanceType.of(
    ec2.InstanceClass.T4G,
    ec2.InstanceSize.MICRO,
  ),
  credentials: rds.Credentials.fromGeneratedSecret("converge_admin"),
  databaseName: "converge",
  allocatedStorage: 20,
  storageType: rds.StorageType.GP3,
  storageEncrypted: true,
  multiAz: false,
  backupRetention: Duration.days(1),
  deleteAutomatedBackups: true,
  deletionProtection: false,
  removalPolicy: RemovalPolicy.DESTROY,
});
database.secret.applyRemovalPolicy(RemovalPolicy.DESTROY);
const appPassword = new secrets.Secret(stack, "TrainingAppPassword", {
  generateSecretString: { passwordLength: 40, excludePunctuation: true },
  removalPolicy: RemovalPolicy.DESTROY,
});
const databaseEnv = {
  PGHOST: database.dbInstanceEndpointAddress,
  PGPORT: database.dbInstanceEndpointPort,
  PGDATABASE: "converge",
  CONVERGE_RDS_TLS: "1",
};
const image = ecs.ContainerImage.fromAsset(
  fileURLToPath(new URL("../", import.meta.url)),
  {
    platform: assets.Platform.LINUX_ARM64,
  },
);
const container = task.addContainer("Meridian", {
  image,
  environment: {
    ...databaseEnv,
    PGUSER: "converge_app",
    MERIDIAN_REVIEWER: "reviewer",
    S3_BUCKET: datasets.bucketName,
    APP_ORIGIN: `https://${hostname.valueAsString}`,
  },
  secrets: {
    PGPASSWORD: ecs.Secret.fromSecretsManager(appPassword),
    MERIDIAN_PASSWORD: ecs.Secret.fromSecretsManager(password),
  },
  logging: ecs.LogDrivers.awsLogs({ streamPrefix: "meridian", logGroup }),
});
const prepare = task.addContainer("PrepareTrainingDatabase", {
  image,
  essential: false,
  command: ["node", "src/server/prepare-training-db.mjs"],
  environment: { ...databaseEnv, PGUSER: "converge_admin" },
  secrets: {
    PGPASSWORD: ecs.Secret.fromSecretsManager(database.secret, "password"),
    CONVERGE_APP_PASSWORD: ecs.Secret.fromSecretsManager(appPassword),
  },
  logging: ecs.LogDrivers.awsLogs({ streamPrefix: "db-init", logGroup }),
});
container.addContainerDependencies({
  container: prepare,
  condition: ecs.ContainerDependencyCondition.SUCCESS,
});
task.addToTaskRolePolicy(
  new iam.PolicyStatement({
    actions: ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
    resources: [datasets.arnForObjects("datasets/*")],
  }),
);
container.addPortMappings({ containerPort: 4173 });
container.addMountPoints({
  sourceVolume: "evidence",
  containerPath: "/data",
  readOnly: false,
});

const service = new patterns.ApplicationLoadBalancedFargateService(
  stack,
  "Service",
  {
    cluster,
    taskDefinition: task,
    assignPublicIp: true,
    desiredCount: 1,
    minHealthyPercent: 0,
    maxHealthyPercent: 100,
    circuitBreaker: { rollback: true },
    protocol: elb.ApplicationProtocol.HTTPS,
    sslPolicy: elb.SslPolicy.RECOMMENDED_TLS,
    certificate,
    redirectHTTP: true,
    idleTimeout: Duration.seconds(120),
  },
);
database.connections.allowDefaultPortFrom(service.service);
fileSystem.connections.allowDefaultPortFrom(service.service);
service.service.node.addDependency(fileSystem.mountTargetsAvailable);
// Allow the full HTTPS request timeout for in-flight proofs during a single-writer handoff.
service.targetGroup.setAttribute("deregistration_delay.timeout_seconds", "120");
service.targetGroup.configureHealthCheck({
  path: "/healthz",
  interval: Duration.seconds(10),
  healthyThresholdCount: 2,
});

new CfnOutput(stack, "ReviewerUrl", {
  value: `https://${hostname.valueAsString}/home`,
});
new CfnOutput(stack, "DnsTarget", {
  value: service.loadBalancer.loadBalancerDnsName,
});
new CfnOutput(stack, "ReviewerPasswordSecretArn", {
  value: password.secretArn,
});
new CfnOutput(stack, "DatasetBucket", { value: datasets.bucketName });
new CfnOutput(stack, "TrainingDatabaseEndpoint", {
  value: database.dbInstanceEndpointAddress,
});
app.synth();
