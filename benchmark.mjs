import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { encodingForModel } from 'js-tiktoken'
import { parse } from 'yaml'

const client = new Client({ name: 'metrics-check', version: '1.0.0' })
try {
  await client.connect(new StdioClientTransport({ command: process.execPath, args: ['build/index.js'] }))
  const { tools } = await client.listTools()
  assert.deepEqual(tools.map(t => t.name).sort(), ['extract_web_content', 'query_metrics_database'])
  const response = await client.callTool({ name: 'query_metrics_database', arguments: { query: 'cpu' } })
  assert.ok(!response.isError)
  const yaml = response.content[0].text
  const obj = parse(yaml)
  assert.equal(obj.status, 'success')
  assert.equal(obj.data.length, 6)
  assert.equal(obj.data[0].value, 45.2)
  const enc = encodingForModel('gpt-4o')
  for (const [label, text] of Object.entries({compact: JSON.stringify(obj), pretty: JSON.stringify(obj,null,2), yaml})) {
    console.log(label, enc.encode(text).length)
  }
} finally {
  await client.close()
}
