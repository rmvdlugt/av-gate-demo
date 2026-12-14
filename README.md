# AV Gate — public research preview

[Open interactive demo](https://rmvdlugt.github.io/av-gate-demo/)

## Try the local MCP replay

Requires Node.js 20+; no installation of packages, API key, network access, or model credits needed after cloning.

```sh
git clone https://github.com/rmvdlugt/av-gate-demo.git
cd av-gate-demo
node test-replay.cjs
```

The test starts the server as a separate process, initializes MCP 2025-11-25, discovers two tools, evaluates five action scenarios, independently verifies each receipt signature, rejects tampering and malformed input. To use a local MCP-compatible client, configure stdio with absolute paths:

```json
{"mcpServers":{"av-gate":{"command":"/absolute/path/to/node","args":["/absolute/path/to/av-gate-demo/replay-mcp.cjs"]}}}
```

Tool: verify_saved_selection. Example arguments:
```json
{"action":{"operation":"refund","sku":"R101","amount_cents":90000}}
```

Expected mismatch / hold. R100 with 15000 cents is consistent (not permission). The preview_public_key tool returns the ephemeral process key for independent signature checking.

This public Node server is a narrow specialization of the browser policy for **one fixed, previously captured staged recording**. It generates fresh decisions for new actions and new signed receipts; it is not the private Python engine or a live audiovisual inference endpoint. It is not a general verifier of arbitrary observations. No payment, data sharing, or real transaction is executed. A consistent result is eligible for separate authorization only. Signatures prove integrity relative to the process key, not truth, identity, freshness or permission. The public repository contains no private keys or original personal media. The independent local wire test passed; third-party MCP client interoperability is not yet validated. This is not a remotely hosted MCP endpoint or a production security service.
