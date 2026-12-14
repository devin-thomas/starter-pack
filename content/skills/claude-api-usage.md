---
skill_id: claude-api-usage
updated: 2026-12-14
---

# Claude API Usage

## Check and reduce your Claude API usage

Claude API usage is the number of tokens your requests send to Claude and get back, and every token is billed. If your Claude API bill or token count looks higher than it should, start by checking what each call actually used. Every Messages API response includes a `usage` object. Log these four fields on every call:

- `input_tokens`: input tokens that were not read from or written to the prompt cache. When caching is on, this counts only the tokens after the last cache breakpoint, so it can hide a low cache hit rate.
- `cache_creation_input_tokens`: tokens written to the prompt cache.
- `cache_read_input_tokens`: tokens read from the prompt cache.
- `output_tokens`: tokens Claude generated.

Your total input is `input_tokens` plus `cache_creation_input_tokens` plus `cache_read_input_tokens`. The Claude Console also shows usage and cost for your organization. Once you can see where the tokens go, the levers below are the usual ways to bring Claude API usage and cost down: prompt caching, the Batch API, model choice, effort, and context management.

The Claude API Usage skill helps an AI coding agent do this audit for you. It scans your code for call sites that miss these savings, checks whether caching really works, totals your usage from logs, and points to the fix for each problem.

## Prompt caching

On the Messages API, prompt caching is opt-in: you turn it on by adding `cache_control`, either once at the top level of the request (automatic caching) or on specific content blocks. The cache covers the prompt prefix in this order: tools, then system, then messages. By default a cached prefix lasts 5 minutes, and each read refreshes it at no extra cost. A 1-hour cache lifetime is available at a higher write price.

Cache writes cost more than normal input: 1.25 times the base input price for the 5-minute cache, and 2 times for the 1-hour cache. Cache reads cost much less: 0.1 times the base input price on most models, 0.05 times on Claude Opus 5.5 and Claude Sonnet 5.5, and 0.025 times on Claude Fable 5.2. With the 5-minute cache, caching pays off after one cache read. Keep anything that changes on every request, such as timestamps or IDs, after the cached part, because a change inside the prefix causes a cache miss. Prompts shorter than the model's minimum cacheable length are not cached, and the API returns no error when that happens, so check the usage fields to confirm caching worked.

## Batch API

The Message Batches API processes many requests asynchronously instead of one at a time, and charges 50 percent of the standard input and output prices. Use it for work where nobody is waiting on the answer, such as large evaluations, bulk classification, data analysis or overnight jobs. Most batches finish in less than 1 hour. Results are available when every request has finished or after 24 hours, whichever comes first, and a batch expires if it has not finished within 24 hours. Batch discounts stack with prompt caching discounts, although cache hits within a batch are best-effort.

## Model choice

Each Claude model has its own price per million tokens, so the model you pick changes what the same job costs. When a smaller, cheaper model handles a task well, use it for that task and keep the larger model for the steps that need it. Check Anthropic's pricing page for current prices before switching, and test that quality holds on your own tasks after a switch.

## Effort

The effort parameter, `output_config.effort`, controls how many tokens Claude spends when it responds, trading thoroughness against token use. Most models default to high effort. Claude Opus 5.5 and Claude Haiku 5.5 default to medium. Lowering effort saves tokens, with some reduction in capability, so lower it where your tests show quality holds.

## Context management

Long agent loops and conversations resend earlier turns, which adds input tokens. Compaction replaces older turns with a summary that Claude writes, which keeps the active context smaller. Context editing clears old tool results or earlier thinking blocks from the conversation. Both help keep long-running work inside the context window and cut the tokens sent on later calls.
