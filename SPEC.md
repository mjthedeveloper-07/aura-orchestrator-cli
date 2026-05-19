# SPEC.md

## §G Goals
- Create a bug bounty skill that can take arbitrary information as input and identify potential bugs.
- The skill should be extensible to support various bug types (e.g., security, logic, performance).
- Provide a simple interface for users to invoke the skill with input data and receive a bug report.

## §C Context
We are extending the pi coding agent with a new skill focused on automated bug detection. The skill will be used by developers and security researchers to quickly surface issues in code, configurations, or other artifacts.

## §I Interface
### Input
- `input`: string or file path containing the information to analyze (e.g., source code, logs, configuration).
- `type`: optional string specifying the bug category to focus on (e.g., "security", "logic", "performance"). If omitted, all categories are considered.

### Output
- A markdown bug report listing each identified bug with:
  - **ID**: unique identifier.
  - **Type**: bug category.
  - **Location**: file/line or description.
  - **Description**: concise explanation.
  - **Severity**: low/medium/high/critical.
  - **Suggested Fix**: optional remediation steps.

## §V Invariants
- V1: The skill must never modify the input data; it is read‑only.
- V2: Every bug reported must include a non‑empty description.
- V3: Severity levels must be drawn from the fixed set {low, medium, high, critical}.
- V4: If the input is a file path, the skill must verify the file exists before processing.

## §T Tasks
- T.1: Define the skill directory structure and required files (skill.md, index.js, etc.).
- T.2: Implement the input handling layer (string vs file path).
- T.3: Implement generic bug detectors for security, logic, and performance (placeholder implementations).
- T.4: Assemble the detector results into the markdown report format.
- T.5: Add unit tests for each detector and the report generator.
- T.6: Document usage examples in the skill's README.
- T.7: Perform a manual review to ensure invariants hold.

## §B Bugs
- (empty)