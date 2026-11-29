import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../api/client';

const AuthContext = createContext(null);

// Holds the signed-in user, the branch list, and the branch the pages should use
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [branches, setBranches] = useState([]);
  const [branchId, setBranchId] = useState(null);
  const [loading, setLoading] = useState(true);

  const startSession = useCallback(async (signedIn) => {
    const data = await apiRequest('branches.php');
    const list = data.branches.map((b) => ({ ...b, branch_id: Number(b.branch_id) }));

    // The Administrator starts on the first branch; other roles are locked to their own
    const firstBranch = list.length > 0 ? list[0].branch_id : null;
    const ownBranch = signedIn.branch_id ? Number(signedIn.branch_id) : null;

    setBranches(list);
    setBranchId(signedIn.role === 'Administrator' ? firstBranch : ownBranch);
    setUser(signedIn);
  }, []);

  useEffect(() => {
    apiRequest('auth/me.php')
      .then((data) => startSession(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, [startSession]);

  async function login(username, password) {
    const data = await apiRequest('auth/login.php', {
      method: 'POST',
      body: { username, password },
    });
    await startSession(data.user);
  }

  async function logout() {
    try {
      await apiRequest('auth/logout.php', { method: 'POST' });
    } catch {
      // Clear the local session even if the server cannot be reached
    } finally {
      setUser(null);
      setBranches([]);
      setBranchId(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{ user, branches, branchId, setBranchId, loading, login, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}