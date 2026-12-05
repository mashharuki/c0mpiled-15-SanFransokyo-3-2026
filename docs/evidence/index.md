# Engineering evidence

Every capability in Converge is backed by reproducible test runs, failure records, and verification artifacts.

| Evidence report                                                  | What it covers                                                                                                  |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| [Quality checks](quality-checks.md)                              | Static quality gates (`biome`, `knip`, `jscpd`, Bash syntax) and zero-duplication enforcement                   |
| [Converge product verification](programmable-ip.md)              | Exact Shapley coalition scoring, license checks, cent-conserving splits, version pinning, and tamper detection  |
| [PSI and ZKML backend verification](private-inference.md)        | RFC 9497 VOPRF private matching, Noir UltraHonk proofs, rejection paths, cold CRS fix, and offline audit CLI    |
| [Authenticated reviewer deployment](authenticated-deployment.md) | AWS Fargate + EFS deployment, auth gates (`401`), container durability smoke tests, and static dashboard checks |
| [Publishing the documentation site](pages.md)                    | GitHub Pages base-path builds, editable diagram checks, and CI deployment workflow                              |

[Back to Product overview](../index.md) · [Software Factory process](../factory.md)
