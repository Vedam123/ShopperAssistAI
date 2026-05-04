"""
LLM Client — unified interface for Ollama, OpenAI-compatible, DeepSeek, and Claude.
Provider is selected by config.json → llm.provider.
"""
import json
import os
import requests

_ROUTES_DIR  = os.path.dirname(os.path.abspath(__file__))
_BACKEND_DIR = os.path.dirname(_ROUTES_DIR)
_PROJECT_DIR = os.path.dirname(_BACKEND_DIR)
CONFIG_PATH  = os.path.join(_PROJECT_DIR, 'config.json')

with open(CONFIG_PATH) as f:
    _CONFIG = json.load(f)

LLM_CFG       = _CONFIG.get('llm', {})
PROVIDER      = LLM_CFG.get('provider', 'ollama')
AI_ASST_CFG   = _CONFIG.get('ai_assistant', {})


# ── helpers ───────────────────────────────────────────────────────────────────

def _openai_compatible(base_url: str, api_key: str, model: str,
                        messages: list, timeout: int = 60,
                        verify_ssl: bool = True) -> str:
    """Call any OpenAI-compatible chat-completion endpoint."""
    headers = {'Content-Type': 'application/json'}
    if api_key:
        headers['Authorization'] = f'Bearer {api_key}'
    resp = requests.post(
        f'{base_url.rstrip("/")}/chat/completions',
        headers=headers,
        json={'model': model, 'messages': messages, 'temperature': 0.7},
        timeout=timeout,
        verify=verify_ssl,
    )
    resp.raise_for_status()
    return resp.json()['choices'][0]['message']['content']


def _ollama(messages: list) -> str:
    cfg     = LLM_CFG.get('ollama', {})
    base    = cfg.get('base_url', 'http://localhost:11434').rstrip('/')
    model   = cfg.get('model', 'llama3')
    timeout = cfg.get('timeout', 120)

    # Ollama native /api/chat
    resp = requests.post(
        f'{base}/api/chat',
        json={'model': model, 'messages': messages, 'stream': False},
        timeout=timeout,
    )
    resp.raise_for_status()
    return resp.json()['message']['content']


def _openai(messages: list) -> str:
    cfg = LLM_CFG.get('openai', {})
    return _openai_compatible(
        base_url   = cfg.get('base_url', 'https://api.openai.com/v1'),
        api_key    = cfg.get('api_key', ''),
        model      = cfg.get('model', 'gpt-4o'),
        messages   = messages,
        timeout    = cfg.get('timeout', 60),
        verify_ssl = cfg.get('verify_ssl', True),
    )


def _deepseek(messages: list) -> str:
    cfg = LLM_CFG.get('deepseek', {})
    return _openai_compatible(
        base_url = cfg.get('base_url', 'https://api.deepseek.com/v1'),
        api_key  = cfg.get('api_key', ''),
        model    = cfg.get('model', 'deepseek-chat'),
        messages = messages,
        timeout  = cfg.get('timeout', 60),
    )


def _claude(messages: list) -> str:
    cfg      = LLM_CFG.get('claude', {})
    api_key  = cfg.get('api_key', '')
    model    = cfg.get('model', 'claude-sonnet-4-6')
    max_tok  = cfg.get('max_tokens', 4096)

    # Claude uses a separate system message
    system_msg = next((m['content'] for m in messages if m['role'] == 'system'), '')
    chat_msgs  = [m for m in messages if m['role'] != 'system']

    resp = requests.post(
        'https://api.anthropic.com/v1/messages',
        headers={
            'x-api-key':         api_key,
            'anthropic-version': '2023-06-01',
            'content-type':      'application/json',
        },
        json={
            'model':      model,
            'max_tokens': max_tok,
            'system':     system_msg,
            'messages':   chat_msgs,
        },
        timeout=60,
    )
    resp.raise_for_status()
    return resp.json()['content'][0]['text']


# ── public API ────────────────────────────────────────────────────────────────

def chat(messages: list) -> str:
    """
    Send a list of {role, content} messages to the configured LLM.
    Returns the assistant reply string, or raises on error.
    """
    provider = PROVIDER.lower()
    if provider == 'ollama':
        return _ollama(messages)
    elif provider == 'openai':
        return _openai(messages)
    elif provider == 'deepseek':
        return _deepseek(messages)
    elif provider == 'claude':
        return _claude(messages)
    else:
        raise ValueError(f"Unknown LLM provider: '{provider}'. "
                         "Valid options: ollama | openai | deepseek | claude")
