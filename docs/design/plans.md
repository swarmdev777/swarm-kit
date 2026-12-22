# Plans are data and tools are code

**Decision:** a plan can name tools and pass arguments. It has no expressions, conditions or loops.

**Why:** plans may come from a language model or a stranger. What a plan cannot say, nobody has to defend against. A small language also makes for better error messages.

**Options that lost**

- *Generated JavaScript.* Powerful, and impossible to check before it runs.
- *Conditions in the plan.* The first `if` asks for a comparison, then for functions. Put the choice into a tool.

**Price:** some plans need one more tool. The [plan](../api/plan.md) page lists what is checked.
