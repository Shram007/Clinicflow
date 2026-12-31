import os
import socket

import uvicorn


def _find_port(host: str, preferred: int = 8000, max_tries: int = 30) -> int:
    for port in range(preferred, preferred + max_tries):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind((host, port))
                return port
            except OSError:
                continue
    return preferred


def main() -> None:
    host = os.environ.get("BACKEND_HOST", "127.0.0.1")
    port_env = os.environ.get("BACKEND_PORT")
    port = int(port_env) if port_env else _find_port(host)
    uvicorn.run(f"{__package__}.main:app", host=host, port=port, reload=os.environ.get("RELOAD") == "1")


if __name__ == "__main__":
    main()
