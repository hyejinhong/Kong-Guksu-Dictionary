import React, { useState } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import api from '../api';
import { toast } from 'react-hot-toast';
import { PRIVACY_POLICY, TERMS_OF_SERVICE } from '../constants/legalPolicies';
import './V2Main.css';

const API_BASE_URL = process.env.REACT_APP_API_BASE_URL || 'http://localhost:8080';

const V2SignupPage = () => {
  const [formData, setFormData] = useState({
    username: '',
    nickname: '',
    password: '',
    email: '',
  });
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [agreePrivacy, setAgreePrivacy] = useState(false);
  const [viewingPolicy, setViewingPolicy] = useState(null); // 'terms' | 'privacy' | null
  const [loading, setLoading] = useState(false);
  const [isGeneratingNickname, setIsGeneratingNickname] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const allAgreed = agreeTerms && agreePrivacy;

  const handleToggleAllAgree = () => {
    const next = !allAgreed;
    setAgreeTerms(next);
    setAgreePrivacy(next);
  };

  const searchParams = new URLSearchParams(location.search);
  const redirectPath = searchParams.get('redirect') || '/v2';

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const generateRandomNickname = async () => {
    if (isGeneratingNickname) return;
    setIsGeneratingNickname(true);

    try {
      const response = await api.get('/users/nickname/random');

      if (response.data && response.data.code === 0 && response.data.data) {
        setFormData((prev) => ({ ...prev, nickname: response.data.data }));
        toast.success('새로운 닉네임이 생성되었습니다!');
      } else {
        toast.error('닉네임 생성에 실패했습니다.');
      }
    } catch (error) {
      toast.error('서버와의 통신 중 오류가 발생했습니다.');
    } finally {
      setIsGeneratingNickname(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!agreeTerms || !agreePrivacy) {
      toast.error('서비스 이용약관 및 개인정보 수집·이용에 모두 동의해주세요.');
      return;
    }
    setLoading(true);

    try {
      const url = `${API_BASE_URL}/auth/signup`;
      const response = await axios.post(url, {
        username: formData.username,
        password: formData.password,
        nickname: formData.nickname,
        email: formData.email,
        seasoningPreference: formData.seasoningPreference,
      });

      if (response.data && response.data.code === 0) {
        toast.success('회원가입에 성공했습니다! 로그인해주세요.');
        navigate(`/v2/login?redirect=${encodeURIComponent(redirectPath)}`);
      } else {
        toast.error(response.data?.message || '회원가입에 실패했습니다.');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || '서버와의 통신 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="v2-root bg-background flex flex-col items-center justify-center px-6 py-12 overflow-y-auto">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <img src="/apple-touch-icon.png" alt="Logo" className="w-16 h-16 mx-auto mb-4 object-contain animate-bounce-slow" />
          <h1 className="text-4xl font-black text-primary tracking-tighter font-headline mb-2">
            반가워요!
          </h1>
          <p className="text-on-surface-variant font-medium text-sm">콩국수사전의 회원이 되어보세요</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-bold text-outline uppercase ml-4">아이디</label>
            <input
              type="text"
              name="username"
              value={formData.username}
              onChange={handleChange}
              className="w-full px-6 py-4 rounded-3xl bg-surface-container border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold placeholder-outline-variant transition-all"
              placeholder="아이디를 입력하세요"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-outline uppercase ml-4">닉네임</label>
            <div className="relative">
              <input
                type="text"
                name="nickname"
                value={formData.nickname}
                onChange={handleChange}
                className="w-full px-6 py-4 rounded-3xl bg-surface-container border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold placeholder-outline-variant transition-all"
                placeholder="닉네임을 입력하거나 생성하세요"
                required
              />
              <button
                type="button"
                onClick={generateRandomNickname}
                disabled={isGeneratingNickname}
                className="absolute right-2 top-1/2 -translate-y-1/2 bg-secondary text-white text-[10px] font-black px-4 py-2.5 rounded-full hover:bg-secondary/90 active:scale-95 transition-all disabled:opacity-50"
              >
                {isGeneratingNickname ? '생성 중...' : '랜덤 생성'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-outline uppercase ml-4">이메일</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full px-6 py-4 rounded-3xl bg-surface-container border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold placeholder-outline-variant transition-all"
              placeholder="이메일을 입력하세요 (비밀번호 분실 시 필요)"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-outline uppercase ml-4">비밀번호</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="w-full px-6 py-4 rounded-3xl bg-surface-container border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold placeholder-outline-variant transition-all"
              placeholder="비밀번호를 입력하세요"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-outline uppercase ml-4">콩국수 간/양념 취향 🫘</label>
            <div className="grid grid-cols-2 gap-2 p-1">
              {[
                { value: 'SALT', label: '소금 🧂' },
                { value: 'SUGAR', label: '설탕 🍬' },
                { value: 'BOTH', label: '단짠 🧂🍬' },
                { value: 'NONE', label: '순정 🫘' },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, seasoningPreference: option.value }))}
                  className={`py-3 px-4 rounded-2xl font-bold text-sm transition-all border ${
                    (formData.seasoningPreference || 'NONE') === option.value
                      ? 'bg-primary text-background border-primary shadow-md scale-[1.02]'
                      : 'bg-surface-container text-on-surface border-transparent hover:bg-surface-container-high'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* 약관 및 개인정보 동의 */}
          <div className="bg-surface-container rounded-3xl p-4 space-y-3 border border-outline-variant/15">
            <label className="flex items-center gap-2.5 cursor-pointer pb-2.5 border-b border-outline-variant/20">
              <input
                type="checkbox"
                checked={allAgreed}
                onChange={handleToggleAllAgree}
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
                  서비스 이용약관 동의 (만 14세 이상)
                </span>
              </label>
              <button
                type="button"
                onClick={() => setViewingPolicy('terms')}
                className="text-[11px] font-bold text-outline hover:text-primary underline shrink-0 px-1"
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
                className="text-[11px] font-bold text-outline hover:text-primary underline shrink-0 px-1"
              >
                보기
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || !agreeTerms || !agreePrivacy}
            className="w-full py-4 mt-4 rounded-3xl bg-primary text-background font-black text-lg soy-shadow active:scale-95 transition-all disabled:opacity-50"
          >
            {loading ? '가입 중...' : '회원가입 완료'}
          </button>
        </form>

        <div className="text-center pt-4">
          <p className="text-sm text-outline font-medium">
            이미 계정이 있으신가요?{' '}
            <Link 
              to={`/v2/login?redirect=${encodeURIComponent(redirectPath)}`} 
              className="text-secondary font-bold hover:underline"
            >
              로그인하기
            </Link>
          </p>
        </div>

        <div className="pt-6 flex flex-col items-center gap-4 pb-8">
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

      {/* 약관 상세 보기 모달 */}
      {viewingPolicy && (() => {
        const policy = viewingPolicy === 'privacy' ? PRIVACY_POLICY : TERMS_OF_SERVICE;
        return (
          <div
            className="fixed inset-0 z-[100] bg-black/45 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setViewingPolicy(null)}
          >
            <div
              className="bg-background w-full max-w-lg max-h-[80vh] rounded-3xl soy-shadow flex flex-col overflow-hidden border border-outline-variant/20"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-6 py-4 border-b border-outline-variant/15">
                <h2 className="text-lg font-black text-primary">{policy.title}</h2>
                <button
                  type="button"
                  onClick={() => setViewingPolicy(null)}
                  className="p-1.5 rounded-full text-tertiary hover:bg-surface-container-low"
                  aria-label="닫기"
                >
                  <span className="material-symbols-outlined">close</span>
                </button>
              </div>
              <div className="p-6 overflow-y-auto space-y-5 text-left">
                <p className="text-xs text-tertiary leading-relaxed">{policy.subtitle}</p>
                {policy.sections.map((section, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <h3 className="text-sm font-black text-primary">{section.heading}</h3>
                    <div className="space-y-1.5 text-xs text-on-surface/85 leading-relaxed">
                      {section.body.map((line, lineIdx) => (
                        <p key={lineIdx} className="whitespace-pre-line">{line}</p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-4 border-t border-outline-variant/15 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (viewingPolicy === 'privacy') setAgreePrivacy(true);
                    else setAgreeTerms(true);
                    setViewingPolicy(null);
                  }}
                  className="flex-1 py-3 rounded-2xl bg-primary text-background font-bold text-sm active:scale-95 transition-all"
                >
                  동의하고 닫기
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};

export default V2SignupPage;
