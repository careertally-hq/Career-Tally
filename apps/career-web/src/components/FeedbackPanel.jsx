const TOKEN_STORAGE_KEY = 'career_tally_token';

function readStoredToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}

// Replace token state init:
const [tokenInput, setTokenInput] = useState(readStoredToken);
const [token, setToken] = useState(readStoredToken);

function handleConnectToken(e) {
  e.preventDefault();
  const trimmed = tokenInput.trim();
  setToken(trimmed);
  try {
    if (trimmed) window.sessionStorage.setItem(TOKEN_STORAGE_KEY, trimmed);
    else window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function handleClearToken() {
  setTokenInput('');
  setToken('');
  try {
    window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
  setQueueData(null);
  setDispatches([]);
  setFeedbackItems([]);
  setQueueError('');
  setDispatchError('');
  setFeedbackError('');
}
