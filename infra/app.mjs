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
  Stack,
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
  removalPolicy: RemovalPolicy.RETAIN,
});
const accessPoint = fileSystem.addAccessPoint("EvidenceWriter", {
  path: "/meridian",
  createAcl: { ownerUid: "1000", ownerGid: "1000", permissions: "700" },
  posixUser: { uid: "1000", gid: "1000" },
});
const password = new secrets.Secret(stack, "ReviewerPassword", {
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
  retention: logs.RetentionDays.ONE_WEEK,
});
const container = task.addContainer("Meridian", {
  image: ecs.ContainerImage.fromAsset(
    fileURLToPath(new URL("../", import.meta.url)),
    {
      platform: assets.Platform.LINUX_ARM64,
    },
  ),
  environment: { MERIDIAN_REVIEWER: "reviewer" },
  secrets: { MERIDIAN_PASSWORD: ecs.Secret.fromSecretsManager(password) },
  logging: ecs.LogDrivers.awsLogs({ streamPrefix: "meridian", logGroup }),
});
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
fileSystem.connections.allowDefaultPortFrom(service.service);
service.service.node.addDependency(fileSystem.mountTargetsAvailable);
service.targetGroup.configureHealthCheck({ path: "/healthz" });

new CfnOutput(stack, "ReviewerUrl", {
  value: `https://${hostname.valueAsString}/home`,
});
new CfnOutput(stack, "DnsTarget", {
  value: service.loadBalancer.loadBalancerDnsName,
});
new CfnOutput(stack, "ReviewerPasswordSecretArn", {
  value: password.secretArn,
});
app.synth();
