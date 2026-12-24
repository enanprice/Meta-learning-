For anything about Twiceover's marketing, videos, account name or pricing, read `marketing/BRIEF.md` first.

The user's agents are in `.claude/agents/`, and they call them by names they chose. To find who a name is, run `db_list` on the "The agent office" artifact (slug `efc32570-6af7-4e19-9a28-9742edda4ee4`), collection `names`: each document's id is the agent, `name` is its name. If an agent type isn't available in this session, start a general-purpose agent with that file's instructions. Use only the agents they name.
