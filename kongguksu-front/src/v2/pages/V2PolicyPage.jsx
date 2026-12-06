import React from 'react';
import { useNavigate } from 'react-router-dom';
import { PRIVACY_POLICY, TERMS_OF_SERVICE, CONTACT_EMAIL } from '../constants/legalPolicies';
import './V2Main.css';

const V2PolicyPage = ({ type = 'privacy' }) => {
  const navigate = useNavigate();
  const isPrivacy = type === 'privacy';
  const policy = isPrivacy ? PRIVACY_POLICY : TERMS_OF_SERVICE;

  return (
    <div className="v2-root bg-background text-on-surface min-h-screen flex flex-col">
      <title>{`${policy.title} | 콩국수 사전`}</title>

      {/* Top Header */}
      <header className="fixed top-0 w-full z-50 bg-[#FDF9ED]/85 backdrop-blur-xl flex items-center justify-between px-6 py-4 border-b border-outline-variant/10">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="text-[#695E34] hover:bg-[#FCEBB6]/20 transition-colors active:scale-95 duration-200 p-2 rounded-full"
          aria-label="뒤로 가기"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <div
          onClick={() => navigate('/v2')}
          className="flex items-center gap-2 cursor-pointer"
        >
          <img src="/apple-touch-icon.png" alt="Icon" className="w-6 h-6 object-contain" />
          <h1 className="text-[#695E34] font-['Plus_Jakarta_Sans'] font-semibold text-lg tracking-tight">
            {policy.title}
          </h1>
        </div>
        <div className="w-10" />
      </header>

      <main className="flex-1 pt-24 pb-16 px-4 max-w-2xl mx-auto w-full space-y-6">
        {/* Policy Switch Tabs */}
        <div className="flex gap-2 bg-surface-container-low p-1.5 rounded-3xl">
          <button
            type="button"
            onClick={() => navigate('/v2/terms', { replace: true })}
            className={`flex-1 py-2.5 rounded-[1.25rem] font-bold text-sm transition-all ${
              !isPrivacy
                ? 'bg-primary text-background soy-shadow'
                : 'text-tertiary hover:bg-surface-container-high'
            }`}
          >
            서비스 이용약관
          </button>
          <button
            type="button"
            onClick={() => navigate('/v2/privacy', { replace: true })}
            className={`flex-1 py-2.5 rounded-[1.25rem] font-bold text-sm transition-all ${
              isPrivacy
                ? 'bg-primary text-background soy-shadow'
                : 'text-tertiary hover:bg-surface-container-high'
            }`}
          >
            개인정보 처리방침
          </button>
        </div>

        {/* Summary Card */}
        <section className="bg-surface-container-lowest p-6 rounded-3xl soy-shadow border border-outline-variant/10 space-y-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-2xl font-black text-primary tracking-tight">{policy.title}</h2>
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-secondary-container/60 text-on-secondary-container">
              시행일: {policy.effectiveDate}
            </span>
          </div>
          <p className="text-sm text-tertiary leading-relaxed">{policy.subtitle}</p>
        </section>

        {/* Policy Sections */}
        <section className="space-y-4">
          {policy.sections.map((section, idx) => (
            <article
              key={idx}
              className="bg-surface-container-lowest p-6 rounded-3xl shadow-xs border border-outline-variant/10 space-y-3"
            >
              <h3 className="text-base font-black text-primary">{section.heading}</h3>
              <div className="space-y-2 text-sm text-on-surface/85 leading-relaxed">
                {section.body.map((paragraph, pIdx) => (
                  <p key={pIdx} className="whitespace-pre-line">
                    {paragraph}
                  </p>
                ))}
              </div>
            </article>
          ))}
        </section>

        {/* Contact Footer */}
        <section className="bg-surface-container-low/70 p-5 rounded-3xl text-center space-y-2">
          <p className="text-xs text-tertiary font-medium">
            약관 및 개인정보 관련 문의 · 회원 탈퇴 요청
          </p>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex items-center gap-1.5 text-sm font-black text-primary hover:underline"
          >
            <span className="material-symbols-outlined text-[18px]">mail</span>
            <span>{CONTACT_EMAIL}</span>
          </a>
        </section>
      </main>
    </div>
  );
};

export default V2PolicyPage;
