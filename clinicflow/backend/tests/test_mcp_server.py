"""
Unit tests for the ClinicFlow MCP server JSON-RPC handler.
No network calls required — tests only the protocol layer.
"""
import io
import json

from clinicflow.backend.mcp_server import handle_request, run_stdio


def test_initialize_returns_server_info():
    resp = handle_request({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {}})
    assert resp["result"]["serverInfo"]["name"] == "clinicflow"
    assert resp["result"]["protocolVersion"] == "2024-11-05"


def test_tools_list_contains_all_tools():
    resp = handle_request({"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}})
    names = [t["name"] for t in resp["result"]["tools"]]
    for expected in ["generate_soap_note", "list_visits", "get_visit"]:
        assert expected in names, f"Missing tool: {expected}"


def test_tools_have_valid_input_schemas():
    resp = handle_request({"jsonrpc": "2.0", "id": 3, "method": "tools/list", "params": {}})
    for tool in resp["result"]["tools"]:
        assert "inputSchema" in tool, f"Tool {tool['name']} missing inputSchema"
        assert tool["inputSchema"]["type"] == "object"


def test_unknown_method_returns_error():
    resp = handle_request({"jsonrpc": "2.0", "id": 4, "method": "unknown/method", "params": {}})
    assert "error" in resp
    assert resp["error"]["code"] == -32601


def test_unknown_tool_call_returns_is_error_true():
    resp = handle_request({
        "jsonrpc": "2.0",
        "id": 5,
        "method": "tools/call",
        "params": {"name": "nonexistent_tool", "arguments": {}},
    })
    assert resp["result"]["isError"] is True


def test_stdout_carries_only_replies(fake_openai, monkeypatch, capsys):
    """Logs go to stderr and notifications get no answer, or MCP hosts lose the connection."""
    requests = [
        {"jsonrpc": "2.0", "method": "notifications/initialized"},
        {
            "jsonrpc": "2.0",
            "id": 6,
            "method": "tools/call",
            "params": {"name": "generate_soap_note", "arguments": {"transcript": "3-day headache"}},
        },
    ]
    monkeypatch.setattr("sys.stdin", io.StringIO("\n".join(map(json.dumps, requests))))
    run_stdio()
    lines = capsys.readouterr().out.splitlines()
    assert [json.loads(line)["id"] for line in lines] == [6]
