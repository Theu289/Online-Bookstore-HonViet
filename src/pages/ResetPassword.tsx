import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { KeyRound } from 'lucide-react';
import { api } from '../lib/api';
import { useStore } from '../context/StoreContext';

export default function ResetPassword() {
  const { hash, search } = useLocation();
  const { refreshUser } = useStore();
  const token = new URLSearchParams(hash.slice(1)).get('token') || '';
  const byCode = new URLSearchParams(search).get('method') === 'code';
  const valid = byCode || /^[a-f0-9]{64}$/.test(token);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(!byCode && valid);
  const [linkError, setLinkError] = useState('');
  const [minimum, setMinimum] = useState(8);
  useEffect(() => {
    if (byCode || !valid) return;
    const controller = new AbortController();
    setChecking(true);
    api<{ minLength: number }>('/auth/password-reset/validate', {
      method: 'POST',
      body: JSON.stringify({ token }),
      signal: controller.signal,
    })
      .then((result) => {
        setMinimum(result.minLength);
        setLinkError('');
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setLinkError(failure.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setChecking(false);
      });
    return () => controller.abort();
  }, [token, byCode, valid]);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    if (data.get('password') !== data.get('confirmation')) {
      setError('Hai mật khẩu chưa khớp.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api('/auth/password-reset/confirm', {
        method: 'POST',
        body: JSON.stringify({
          ...(byCode
            ? { email: String(data.get('email')).trim(), code: data.get('code') }
            : { token }),
          password: data.get('password'),
        }),
      });
      window.history.replaceState(window.history.state, '', window.location.pathname);
      setDone(true);
      void refreshUser().catch(() => {});
    } catch (failure) {
      setError((failure as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <main className="admin-login-page hv-sign-in">
      <div className="hv-sign-in-card">
        <div className="hv-sign-in-brand">
          <KeyRound size={20} /> Hồn Việt
        </div>
        <div className="auth-form">
          <h1>Đặt mật khẩu mới</h1>
          {done ? (
            <p className="auth-notice" role="status">
              Đã đổi mật khẩu. Bạn có thể đăng nhập lại.
            </p>
          ) : checking ? (
            <p role="status">Đang xác minh liên kết…</p>
          ) : !valid || linkError ? (
            <p className="form-error" role="alert">
              {linkError || 'Liên kết thiếu mã hợp lệ. Hãy yêu cầu một liên kết mới.'}
            </p>
          ) : (
            <form className="stack-form" onSubmit={submit}>
              {byCode && (
                <>
                  <p className="context-note">
                    Nhập email đăng nhập và mã khôi phục 6 chữ số đã lưu. Mã cũ vẫn được hỗ trợ.
                  </p>
                  <label>
                    Email đăng nhập
                    <input
                      name="email"
                      type="email"
                      autoComplete="username"
                      maxLength={254}
                      required
                    />
                  </label>
                  <label>
                    Mã khôi phục
                    <input
                      name="code"
                      type="text"
                      inputMode="numeric"
                      placeholder="000000"
                      spellCheck={false}
                      autoComplete="off"
                      maxLength={64}
                      required
                    />
                  </label>
                  <p className="context-note">
                    Sau 5 lần nhập sai, mã sẽ hết hiệu lực. Khi đó, hãy dùng phương thức khôi phục
                    qua email.
                  </p>
                </>
              )}
              <label>
                Mật khẩu mới
                <input
                  type="password"
                  name="password"
                  autoComplete="new-password"
                  required
                  minLength={minimum}
                  maxLength={72}
                />
              </label>
              <label>
                Nhập lại mật khẩu
                <input
                  type="password"
                  name="confirmation"
                  autoComplete="new-password"
                  required
                  minLength={minimum}
                  maxLength={72}
                />
              </label>
              <p className="context-note">
                Mật khẩu cần ít nhất {minimum} ký tự. Sau khi đổi, mọi phiên đăng nhập cũ sẽ kết
                thúc và mã khôi phục cũ sẽ hết hiệu lực.
              </p>
              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}
              <button className="button primary" disabled={busy}>
                {busy ? 'Đang lưu…' : 'Lưu mật khẩu mới'}
              </button>
            </form>
          )}
          <Link className="auth-return" to="/tai-khoan">
            Đến trang đăng nhập
          </Link>
        </div>
      </div>
    </main>
  );
}
