import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import './V2Main.css';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8080';

const V2LoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // URL 파라미터에서 redirect 경로 추출
  const searchParams = new URLSearchParams(location.search);
  const redirectPath = searchParams.get('redirect') || '/v2';

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const url = `${API_BASE_URL}/login`;
      const response = await axios.post(url, { username, password });

      if (response.data && response.data.code === 0 && response.data.data?.token) {
        const { token, refreshToken, exp } = response.data.data;
        localStorage.setItem('token', token);
        localStorage.setItem('refreshToken', refreshToken);
        localStorage.setItem('exp', exp);

        try {
          const payload = JSON.parse(atob(token.split('.')[1]));
          localStorage.setItem('role', payload.role);
        } catch (decodeError) {
          console.error('Token decoding failed:', decodeError);
        }

        try {
          const userRes = await axios.get(`${API_BASE_URL}/users/me`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          if (!userRes.data?.data?.email) {
            toast.custom(
              (t) => (
                <div 
                  onClick={() => {
                    toast.dismiss(t.id);
                    navigate('/v2/mypage');
                  }}
                  className={`${t.visible ? 'animate-enter' : 'animate-leave'} max-w-md w-full bg-[#FDF9ED] shadow-[0_10px_30px_rgba(105,94,52,0.2)] rounded-2xl p-4 border border-[#EBE4C9] flex items-center gap-3 cursor-pointer pointer-events-auto`}
                >
                  <span className="material-symbols-outlined text-[#695E34] text-2xl shrink-0">mark_email_unread</span>
                  <div className="flex-1 text-xs text-[#695E34]">
                    <p className="font-black text-sm">이메일을 등록해 주세요!</p>
                    <p className="font-bold opacity-80 mt-0.5">아이디/비밀번호 분실 방지를 위해 마이페이지에서 이메일을 등록해 주세요.</p>
                  </div>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      toast.dismiss(t.id);
                    }} 
                    className="text-xs font-black text-[#695E34]/60 hover:text-[#695E34] p-1"
                  >
                    닫기
                  </button>
                </div>
              ),
              { duration: 6000 }
            );
          } else {
            toast.success('로그인에 성공했습니다!');
          }
        } catch (err) {
          toast.success('로그인에 성공했습니다!');
        }

        navigate(redirectPath);
      } else {
        toast.error(response.data?.message || '로그인에 실패했습니다.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || '서버와의 통신 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="v2-root bg-background flex flex-col items-center justify-center px-6">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <img src="/apple-touch-icon.png" alt="Logo" className="w-20 h-20 mx-auto mb-4 object-contain animate-bounce-slow" />
          <h1 className="text-4xl font-black text-primary tracking-tighter font-headline mb-2">
            콩국수사전
          </h1>
          <p className="text-on-surface-variant font-medium">다시 만나서 반가워요!</p>
        </div>

        <form onSubmit={handleLogin} className="mt-8 space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-bold text-outline uppercase ml-4">아이디</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-6 py-4 rounded-3xl bg-surface-container border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold placeholder-outline-variant"
              placeholder="아이디를 입력하세요"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-outline uppercase ml-4">비밀번호</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-6 py-4 rounded-3xl bg-surface-container border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold placeholder-outline-variant"
              placeholder="비밀번호를 입력하세요"
              required
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 mt-4 rounded-3xl bg-primary text-background font-black text-lg soy-shadow active:scale-95 transition-all disabled:opacity-50"
          >
            {loading ? '로그인 중...' : '로그인'}
          </button>
        </form>

        <div className="text-center pt-4 space-y-2">
          <p className="text-sm text-outline font-medium">
            계정이 없으신가요?{' '}
            <Link 
              to={`/v2/signup?redirect=${encodeURIComponent(redirectPath)}`} 
              className="text-secondary font-bold hover:underline"
            >
              회원가입하기
            </Link>
          </p>
          <div className="flex justify-center items-center gap-4 pt-1">
            <Link 
              to="/v2/find-id" 
              className="text-outline hover:text-secondary font-bold text-xs transition-colors"
            >
              아이디 찾기
            </Link>
            <span className="text-outline-variant text-xs">|</span>
            <Link 
              to="/v2/forgot-password" 
              className="text-outline hover:text-secondary font-bold text-xs transition-colors"
            >
              비밀번호 찾기
            </Link>
          </div>
        </div>

        <div className="pt-8 flex flex-col items-center gap-4">
          <button
            onClick={() => navigate('/v2')}
            className="text-outline-variant hover:text-outline font-bold flex items-center gap-2 transition-colors"
          >
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            홈으로 돌아가기
          </button>
          <div className="flex items-center gap-3 text-[11px] text-outline/80">
            <Link to="/v2/terms" className="hover:text-primary hover:underline font-medium">
              서비스 이용약관
            </Link>
            <span className="text-outline-variant">|</span>
            <Link to="/v2/privacy" className="hover:text-primary hover:underline font-black text-primary/90">
              개인정보 처리방침
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default V2LoginPage;
