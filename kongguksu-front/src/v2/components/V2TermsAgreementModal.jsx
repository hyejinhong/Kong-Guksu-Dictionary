import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../api';
import { PRIVACY_POLICY, TERMS_OF_SERVICE } from '../constants/legalPolicies';

const EXEMPT_PATHS = [
  '/v2/privacy',
  '/v2/terms',
  '/privacy',
  '/terms',
  '/v2/login',
  '/v2/signup',
  '/v2/find-id',
  '/v2/forgot-password',
  '/reset-password',
];

const hasValidToken = () => {
  const token = localStorage.getItem('token');
  const exp = localStorage.getItem('exp');
  if (!token || !exp) return false;
  const now = Math.floor(Date.now() / 1000);
  const expirySec = Number(exp) > 1e11 ? Math.floor(Number(exp) / 1000) : Number(exp);
  return now < expirySec;
};

const clearAuthStorage = () => {
  localStorage.removeItem('token');
  localStorage.removeItem('refreshToken');
  localStorage.removeItem('exp');
  localStorage.removeItem('role');
};

const V2TermsAgreementModal = () => {
  const location = useLocation();
  const checkedTokenRef = useRef(null);

  const [isOpen, setIsOpen] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [viewingPolicy, setViewingPolicy] = useState(null); // 'terms' | 'privacy' | null
  const [submitting, setSubmitting] = useState(false);

  // 동의 거부 -> 즉시 탈퇴 모드
  const [withdrawMode, setWithdrawMode] = useState(false);
  const [withdrawPassword, setWithdrawPassword] = useState('');
  const [withdrawConfirm, setWithdrawConfirm] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);

  const isExemptRoute = EXEMPT_PATHS.some((path) => location.pathname.startsWith(path));

  useEffect(() => {
    if (isExemptRoute) {
      setIsOpen(false);
      return;
    }

    if (!hasValidToken()) {
      checkedTokenRef.current = null;
      setIsOpen(false);
      return;
    }

    const token = localStorage.getItem('token');
    if (checkedTokenRef.current === token) {
      return;
    }

    let cancelled = false;
    const checkTermsAgreement = async () => {
      try {
        const res = await api.get('/users/me');
        const profile = res.data?.data;
        if (!cancelled && profile) {
          checkedTokenRef.current = token;
          if (profile.termsAgreed === false) {
            setIsOpen(true);
          } else {
            setIsOpen(false);
          }
        }
      } catch (err) {
        // 인증 실패 등은 api 인터셉터에서 처리
      }
    };

    checkTermsAgreement();
    return () => {
      cancelled = true;
    };
  }, [location.pathname, isExemptRoute]);

  if (!isOpen) return null;

  const allAgreed = agreeTerms && agreePrivacy;

  const handleToggleAll = () => {
    const next = !allAgreed;
    setAgreeTerms(next);
    setAgreePrivacy(next);
  };

  const handleAgreeSubmit = async () => {
    if (!agreeTerms || !agreePrivacy) {
      toast.error('필수 약관에 모두 동의해주세요.');
      return;
    }

    try {
      setSubmitting(true);
      const res = await api.post('/users/me/agree-terms');
      if (res.data?.code === 0) {
        toast.success('약관 동의가 완료되었습니다. 계속 이용해 주세요!');
        setIsOpen(false);
      } else {
        toast.error(res.data?.message || '약관 동의 처리에 실패했습니다.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || '약관 동의 처리 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    const refreshToken = localStorage.getItem('refreshToken');
    if (refreshToken) {
      try {
        await api.post('/auth/logout', { refreshToken });
      } catch (e) {
        // ignore
      }
    }
    clearAuthStorage();
    checkedTokenRef.current = null;
    setIsOpen(false);
    toast.success('로그아웃되었습니다.');
    window.location.replace('/v2');
  };

  const handleWithdraw = async (e) => {
    e.preventDefault();
    if (!withdrawPassword.trim()) {
      toast.error('현재 비밀번호를 입력해주세요.');
      return;
    }
    if (!withdrawConfirm) {
      toast.error('탈퇴 안내 사항에 동의해주세요.');
      return;
    }

    try {
      setWithdrawing(true);
      const res = await api.delete('/users/me', {
        data: { password: withdrawPassword },
      });
      if (res.data?.code === 0) {
        clearAuthStorage();
        checkedTokenRef.current = null;
        setIsOpen(false);
        toast.success('회원 탈퇴가 완료되었습니다.');
        window.location.replace('/v2');
      } else {
        toast.error(res.data?.message || '회원 탈퇴에 실패했습니다.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || '비밀번호가 일치하지 않거나 탈퇴 처리에 실패했습니다.');
    } finally {
      setWithdrawing(false);
    }
  };

  const activePolicy = viewingPolicy === 'privacy' ? PRIVACY_POLICY : TERMS_OF_SERVICE;

  return (
    <div className="v2-root fixed inset-0 z-[120] bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-background w-full max-w-md max-h-[88vh] rounded-[2rem] soy-shadow border border-outline-variant/20 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-outline-variant/15 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <img src="/apple-touch-icon.png" alt="Logo" className="w-6 h-6 object-contain" />
            <h2 className="text-lg font-black text-primary tracking-tight">
              {viewingPolicy
                ? activePolicy.title
                : withdrawMode
                  ? '회원 탈퇴'
                  : '약관 및 개인정보 동의 안내'}
            </h2>
          </div>
          {(viewingPolicy || withdrawMode) && (
            <button
              type="button"
              onClick={() => {
                setViewingPolicy(null);
                setWithdrawMode(false);
              }}
              className="text-xs font-bold text-tertiary hover:text-primary px-2 py-1 rounded-full"
            >
              돌아가기
            </button>
          )}
        </div>

        {/* Body */}
        {viewingPolicy ? (
          <>
            <div className="p-6 overflow-y-auto space-y-4 text-left flex-1">
              <p className="text-xs text-tertiary leading-relaxed">{activePolicy.subtitle}</p>
              {activePolicy.sections.map((section, idx) => (
                <div key={idx} className="space-y-1.5">
                  <h3 className="text-sm font-black text-primary">{section.heading}</h3>
                  <div className="space-y-1 text-xs text-on-surface/85 leading-relaxed">
                    {section.body.map((line, lineIdx) => (
                      <p key={lineIdx} className="whitespace-pre-line">{line}</p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-outline-variant/15">
              <button
                type="button"
                onClick={() => {
                  if (viewingPolicy === 'privacy') setAgreePrivacy(true);
                  else setAgreeTerms(true);
                  setViewingPolicy(null);
                }}
                className="w-full py-3 rounded-2xl bg-primary text-background font-bold text-sm active:scale-95 transition-all"
              >
                동의하고 돌아가기
              </button>
            </div>
          </>
        ) : withdrawMode ? (
          <form onSubmit={handleWithdraw} className="p-6 space-y-4 overflow-y-auto">
            <div className="bg-error-container/35 border border-error/20 rounded-2xl p-4 space-y-1.5 text-xs text-on-surface/85 leading-relaxed">
              <p className="font-black text-error">탈퇴 전 꼭 확인해 주세요</p>
              <p>• 아이디, 이메일, 프로필 사진 등 모든 개인정보와 팔로우·알림 내역은 즉시 파기(익명화)되며 복구할 수 없습니다.</p>
              <p>• 작성하신 콩국수 리뷰·별점 및 댓글은 <strong>&apos;탈퇴한 사용자&apos;</strong>로 익명 표시되어 유지됩니다.</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-outline ml-2 block">현재 비밀번호 확인</label>
              <input
                type="password"
                value={withdrawPassword}
                onChange={(e) => setWithdrawPassword(e.target.value)}
                placeholder="비밀번호를 입력하세요"
                className="w-full px-4 py-3 rounded-2xl bg-surface-container border-none focus:ring-2 focus:ring-error text-sm font-bold"
                required
              />
            </div>

            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={withdrawConfirm}
                onChange={(e) => setWithdrawConfirm(e.target.checked)}
                className="w-4 h-4 mt-0.5 rounded accent-red-600 cursor-pointer shrink-0"
              />
              <span className="text-xs font-bold text-on-surface leading-relaxed">
                위 안내 사항을 모두 확인했으며 회원 탈퇴에 동의합니다.
              </span>
            </label>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setWithdrawMode(false)}
                disabled={withdrawing}
                className="flex-1 py-3 rounded-2xl bg-surface-container text-tertiary font-bold text-sm"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={withdrawing || !withdrawPassword.trim() || !withdrawConfirm}
                className="flex-1 py-3 rounded-2xl bg-red-600 text-white font-bold text-sm active:scale-95 transition-all disabled:opacity-50"
              >
                {withdrawing ? '처리 중...' : '회원 탈퇴하기'}
              </button>
            </div>
          </form>
        ) : (
          <div className="p-6 space-y-5 overflow-y-auto">
            <p className="text-sm text-on-surface/85 leading-relaxed">
              콩국수 사전의 <strong className="text-primary">서비스 이용약관</strong> 및{' '}
              <strong className="text-primary">개인정보 처리방침</strong>이 시행되었습니다.
              서비스를 계속 이용하시려면 아래 필수 약관에 동의해 주세요.
            </p>

            <div className="bg-surface-container rounded-2xl p-4 space-y-3 border border-outline-variant/15">
              <label className="flex items-center gap-2.5 cursor-pointer pb-2.5 border-b border-outline-variant/20">
                <input
                  type="checkbox"
                  checked={allAgreed}
                  onChange={handleToggleAll}
                  className="w-4 h-4 rounded accent-[#695E34] cursor-pointer"
                />
                <span className="text-sm font-black text-primary">약관 전체 동의</span>
              </label>

              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#695E34] cursor-pointer shrink-0"
                  />
                  <span className="text-xs font-bold text-on-surface">
                    <span className="text-secondary mr-1">[필수]</span>
                    서비스 이용약관 동의
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setViewingPolicy('terms')}
                  className="text-[11px] font-bold text-outline hover:text-primary underline shrink-0"
                >
                  보기
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                  <input
                    type="checkbox"
                    checked={agreePrivacy}
                    onChange={(e) => setAgreePrivacy(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#695E34] cursor-pointer shrink-0"
                  />
                  <span className="text-xs font-bold text-on-surface">
                    <span className="text-secondary mr-1">[필수]</span>
                    개인정보 수집·이용 및 처리방침 동의
                  </span>
                </label>
                <button
                  type="button"
                  onClick={() => setViewingPolicy('privacy')}
                  className="text-[11px] font-bold text-outline hover:text-primary underline shrink-0"
                >
                  보기
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAgreeSubmit}
              disabled={submitting || !agreeTerms || !agreePrivacy}
              className="w-full py-3.5 rounded-2xl bg-primary text-background font-black text-base soy-shadow active:scale-95 transition-all disabled:opacity-50"
            >
              {submitting ? '처리 중...' : '동의하고 계속 이용하기'}
            </button>

            <div className="flex items-center justify-center gap-4 pt-1 text-xs text-tertiary">
              <button
                type="button"
                onClick={handleLogout}
                className="hover:text-primary hover:underline font-semibold"
              >
                로그아웃
              </button>
              <span className="text-outline-variant">|</span>
              <button
                type="button"
                onClick={() => setWithdrawMode(true)}
                className="hover:text-error hover:underline font-semibold"
              >
                동의하지 않고 회원 탈퇴
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default V2TermsAgreementModal;
