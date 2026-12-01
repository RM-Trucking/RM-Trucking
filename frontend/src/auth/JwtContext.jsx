import PropTypes from 'prop-types';
import { createContext, useEffect, useReducer } from 'react';
import axios, { SESSION_EXPIRED_EVENT } from '../utils/axios';

// ----------------------------------------------------------------------

// NOTE:
// We only build demo at basic level.
// Customer will need to do some extra handling yourself if you want to extend the logic and other features...

// ----------------------------------------------------------------------

const initialState = {
  isInitialized: false,
  isAuthenticated: false,
  user: null,
};

const reducer = (state, action) => {
  if (action.type === 'INITIAL') {
    return {
      isInitialized: true,
      isAuthenticated: action.payload.isAuthenticated,
      user: action.payload.user,
    };
  }
  if (action.type === 'LOGIN') {
    return {
      ...state,
      isAuthenticated: true,
      user: action.payload.user,
    };
  }
  if (action.type === 'REGISTER') {
    return {
      ...state,
      isAuthenticated: true,
      user: action.payload.user,
    };
  }
  if (action.type === 'LOGOUT') {
    return {
      ...state,
      isAuthenticated: false,
      user: null,
    };
  }

  return state;
};

// ----------------------------------------------------------------------

export const AuthContext = createContext(null);

// ----------------------------------------------------------------------

AuthProvider.propTypes = {
  children: PropTypes.node,
};

const getSessionUser = async (signal) => {
  const { data } = await axios.get('/authorization/roles/summary', { signal });
  const user = data?.data ?? data;
  if (data?.success === false || user?.userId == null) {
    throw new Error('Unable to verify the signed-in session.');
  }
  return user;
};

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, initialState);

  useEffect(() => {
    const controller = new AbortController();
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    const expireSession = () => dispatch({ type: 'LOGOUT' });
    window.addEventListener(SESSION_EXPIRED_EVENT, expireSession);
    getSessionUser(controller.signal).then(
      (user) => {
        if (controller.signal.aborted) return;
        dispatch({
          type: 'INITIAL',
          payload: { isAuthenticated: true, user },
        });
      },
      () => {
        if (controller.signal.aborted) return;
        dispatch({
          type: 'INITIAL',
          payload: { isAuthenticated: false, user: null },
        });
      },
    );
    return () => {
      controller.abort();
      window.removeEventListener(SESSION_EXPIRED_EVENT, expireSession);
    };
  }, []);

  // LOGIN
  const login = async (identifier, password) => {
    const { data } = await axios.post('/authorization/login', {
      identifier,
      password,
    });
    if (data?.success !== true || data.data?.authenticated !== true) {
      throw new Error(data?.message || 'Unable to sign in.');
    }
    const user = await getSessionUser();
    dispatch({
      type: 'LOGIN',
      payload: {
        isAuthenticated: true,
        user,
      },
    });
  };

  // REGISTER
  const register = async (email, password, firstName, lastName) => {
    await axios.post('/api/account/register', {
      email,
      password,
      firstName,
      lastName,
    });
    const user = await getSessionUser();

    dispatch({
      type: 'REGISTER',
      payload: {
        user,
      },
    });
  };

  // LOGOUT
  const logout = async () => {
    const { data } = await axios.post('/authorization/logout');
    if (data?.success === false) throw new Error(data.message || 'Unable to sign out.');
    dispatch({
      type: 'LOGOUT',
    });
  };

  return (
    <AuthContext.Provider
      value={{
        ...state,
        method: 'jwt',
        login,
        logout,
        register,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
