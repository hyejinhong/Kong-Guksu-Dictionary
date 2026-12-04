// App.js
import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import MainLayout from "./MainLayout"; // 새로운 MainLayout 임포트
import RestaurantDetailPage from "./components/RestaurantDetail";
import AdminRestaurantSubmissions from "./pages/AdminRestaurantSubmissions";
import MyDictionary from "./pages/MyDictionary";
import V2MainPage from "./v2/pages/V2MainPage";
import V2LoginPage from "./v2/pages/V2LoginPage";
import V2SignupPage from "./v2/pages/V2SignupPage";
import V2SubmissionPage from "./v2/pages/V2SubmissionPage";
import V2RestaurantDetailPage from "./v2/pages/V2RestaurantDetailPage";
import V2SavedRestaurantsPage from "./v2/pages/V2SavedRestaurantsPage";
import V2MyPage from "./v2/pages/V2MyPage";
import V2RankingPage from "./v2/pages/V2RankingPage";
import V2ForgotPasswordPage from "./v2/pages/V2ForgotPasswordPage";
import V2ResetPasswordPage from "./v2/pages/V2ResetPasswordPage";
import V2FindIdPage from "./v2/pages/V2FindIdPage";
import V2UserDictionaryPage from "./v2/pages/V2UserDictionaryPage";
import V2PolicyPage from "./v2/pages/V2PolicyPage";
import { NotificationProvider } from "./v2/contexts/NotificationContext";
import V2NotificationModal from "./v2/components/V2NotificationModal";
import V2TermsAgreementModal from "./v2/components/V2TermsAgreementModal";

import { Toaster } from 'react-hot-toast';

function App() {
  return (
    <NotificationProvider>
      <Router>
        <Routes>
          {/* V1 -> V2 Redirects */}
          <Route path="/login" element={<Navigate to="/v2/login" replace />} />
          <Route path="/signup" element={<Navigate to="/v2/signup" replace />} />
          <Route path="/mypage" element={<Navigate to="/v2/mypage" replace />} />
          <Route path="/submit-restaurant" element={<Navigate to="/v2/submit" replace />} />
          <Route path="/restaurant/:id" element={<Navigate to="/v2/restaurant/:id" replace />} />
          <Route path="/ranking" element={<Navigate to="/v2/ranking" replace />} />
          {/* 나의 사전(visited-restaurants)은 V2의 '저장됨(saved)'과 매칭되므로 리다이렉트 */}
          <Route path="/visited-restaurants" element={<Navigate to="/v2/saved" replace />} />

          <Route path="/v2/login" element={<V2LoginPage />} />
          <Route path="/v2/signup" element={<V2SignupPage />} />
          <Route path="/v2/find-id" element={<V2FindIdPage />} />
          <Route path="/v2/submit" element={<V2SubmissionPage />} />
          <Route path="/v2/restaurant/:id" element={<V2RestaurantDetailPage />} />
          <Route path="/v2/saved" element={<V2SavedRestaurantsPage />} />
          <Route path="/v2/users/:userId/dictionary" element={<V2UserDictionaryPage />} />
          <Route path="/v2/mypage" element={<V2MyPage />} />
          <Route path="/v2/ranking" element={<V2RankingPage />} />
          <Route path="/v2/forgot-password" element={<V2ForgotPasswordPage />} />
          <Route path="/reset-password" element={<V2ResetPasswordPage />} />
          <Route path="/v2/privacy" element={<V2PolicyPage type="privacy" />} />
          <Route path="/v2/terms" element={<V2PolicyPage type="terms" />} />
          <Route path="/privacy" element={<Navigate to="/v2/privacy" replace />} />
          <Route path="/terms" element={<Navigate to="/v2/terms" replace />} />
          
          <Route path="/" element={<MainLayout />}>
            <Route index element={<Navigate to="/v2" replace />} />
            {/* 관리자 페이지는 아직 V2가 없으므로 V1 유지 */}
            <Route path="/admin/restaurant-submissions" element={<AdminRestaurantSubmissions />} />
          </Route>

          <Route path="/v2/*" element={<V2MainPage />} />
        </Routes>
        <V2NotificationModal />
        <V2TermsAgreementModal />
      </Router>
      <Toaster position="top-right" reverseOrder={false} />
    </NotificationProvider>
  );
}

export default App;