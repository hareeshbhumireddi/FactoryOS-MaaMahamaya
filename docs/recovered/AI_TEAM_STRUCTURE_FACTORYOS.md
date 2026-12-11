# AI Team Structure – FactoryOS
**Orchestration Model:** Task-based Antigravity Subagents (`define_subagent` / `invoke_subagent`) + `run_workflow` for parallel/staged pipelines.
- **Note on Continuous Monitoring:** Antigravity subagents are task-based (invoked on demand and notify the coordinator upon completion); they do not run as infinite background daemons unless triggered by a scheduled task.

## Defined Agents
1. `qa-engineer` — Senior QA & Test Automation Engineer
2. `project-manager` — Senior Technical Project Manager
3. `software-developer` — Senior Full-Stack Software Engineer
4. `ai-ml-engineer` — Senior AI/ML & Automation Engineer
