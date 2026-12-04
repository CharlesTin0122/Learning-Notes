# 概述
在UE5.8中内置了UnrealMCP，本内容是介绍如何开启MCP并利用ClaudeCode调用MCP

# 步骤
## 开启插件
- 开启UnrealMCP插件，也可以同时开启Terminal终端插件和EditorToolSet插件，EditorToolSet插件用于连接终端和AiAgent
![](./attachments/UnrealMCP-1782441632635.webp)

![](./attachments/UnrealMCP-1782442955787.webp)
## 设置插件
- 在编辑器偏好设置中设置MCP常驻
- ![](./attachments/UnrealMCP-1782443161232.webp)

- 在命令行中依次执行以下命令
```
# 启用ClaudeCodeMCP
ModelContextProtocol.GenerateClientConfig ClaudeCode 
# 启用所有MCP，包含ClaudeCode、OpenAI、Germini等
ModelContextProtocol.GenerateClientConfig All 
# 开启MCP服务
ModelContextProtocol.StartServer
```
- 执行命令之后，会在项目根路径下生成mcp文件
- ![](./attachments/UnrealMCP-1782445161745.webp)
# 启动AiAgent

- 在项目根目录执行终端，并在终端开启ClaudeCode
- ![](./attachments/UnrealMCP-1782441789453.webp)
- 开启MCP调用
- ![](./attachments/UnrealMCP-1782441881709.webp)
- 键入`/mcp`查看MCP状态
- ![](./attachments/UnrealMCP-1782441954869.webp)
- 现在可以愉快的使用UnrealMCP了