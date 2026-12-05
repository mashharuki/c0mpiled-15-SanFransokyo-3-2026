# How we built Converge

Converge uses each organization's measured AI contribution to allocate simulated fees. The Software Factory links each release to its requirements, code, and test evidence.

[Open the authenticated live demo](https://meridian-review.mashharuki.com/home) to run PSI, generate an inference proof, and inspect the receipt on AWS. You can also <a href="./app/" target="_self">explore the simulated dashboard</a> or [run the evaluation app locally](setup.md#run-the-local-demo).

<FlowArchitecture />

## Software Factory pipeline

![Four stages of the Converge Software Factory. Specify acceptance criteria with Spec Kit, build and review with Codex and gstack, verify in GitHub Actions, and publish the documentation to GitHub Pages. After a failed check, reproduce the failure, record the fix, and run the checks again.](/diagrams/software-factory.svg)

[Open the full-size diagram (editable Draw.io SVG)](/diagrams/software-factory.svg)

## What we improved

- **Requirements tied to tests.** Follow each requirement ID to the scenario that exercises it and the observed result. [Product verification](evidence/programmable-ip.md)
- **A proof failure turned into a regression check.** The first Ubuntu run exposed a proof setup failure. We corrected the parameter size and verified proof generation from an empty cache. [Private inference evidence](evidence/private-inference.md#failures-and-fixes)
- **Documentation checked before it goes live.** The build checks internal links, applies the Pages URL prefix, and verifies the diagram and demo redirect. [Publishing evidence](evidence/pages.md)

[Development process and glossary](factory.md) · [Run Converge locally](setup.md#run-the-local-demo)
