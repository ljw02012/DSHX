import * as McpClient from '@deepseek-ai/dsh-mcp-client';
import { fileURLToPath } from 'node:url';

export const name = 'dsh-tool-vscreen';
export const inject = ['tools'];
export async function apply(ctx) {
  const config = McpClient.Config({transport:'stdio',serverName:'dsha-vscreen',
    command:process.execPath,args:[fileURLToPath(new URL('./server.cjs',import.meta.url))],
    failOnStartupError:true,toolCallTimeoutMs:60000,reconnect:{enabled:false},
    // server.cjs 是 2025 版 stdio 服务（只认 initialize）。legacy 让 SDK 直接 initialize，
    // 跳过 server/discover 探测子进程；DSHA_MCP_VERSION_NEGOTIATION_V1 已按
    // 0.3.0-rc.2 的正式连接与探测两条路径重新锚定，缺失补丁不能视为已验证。
    versionNegotiation:'legacy'});
  let child;
  ctx.effect(function*(){child=ctx.plugin(McpClient,config);yield child.dispose;},'dsha-vscreen-tools');
  await child.await();
}
