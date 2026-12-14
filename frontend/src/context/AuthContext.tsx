import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

interface UserType {
  uid: string;
  name: string | null;
  email: string | null;
  picture: string | null;
}

interface AuthContextType {
  user: UserType | null;
  loading: boolean;
  idToken: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<UserType | null>(null);
  const [loading, setLoading] = useState(true);
  const [idToken, setIdToken] = useState<string | null>(null);

  useEffect(() => {
    const hydrate = async () => {
      const token = localStorage.getItem('authToken');
      if (!token) {
        setUser(null);
        setIdToken(null);
        setLoading(false);
        return;
      }

      try {
        const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
        const response = await fetch(`${apiUrl}/auth/verify`, {
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include'
        });

        if (!response.ok) throw new Error('Invalid session');
        const profile = await response.json();
        setUser(profile);
        setIdToken(token);
      } catch {
        localStorage.removeItem('authToken');
        setUser(null);
        setIdToken(null);
      } finally {
        setLoading(false);
      }
    };

    hydrate();
  }, []);

  const signIn = async (): Promise<void> => {
    const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
    const response = await fetch(`${apiUrl}/auth/google`, { credentials: 'include' });
    if (!response.ok) throw new Error('Could not start Google authentication');
    const { authUrl } = await response.json();
    window.location.href = authUrl;
  };

  const signOut = async (): Promise<void> => {
    try {
      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
      await fetch(`${apiUrl}/auth/logout`, { method: 'POST', credentials: 'include' });
    } finally {
      localStorage.removeItem('authToken');
      setUser(null);
      setIdToken(null);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, idToken, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
