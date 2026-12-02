import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import V2UserAvatar from '../components/V2UserAvatar';
import api from '../api';
import './V2Main.css';
import { useNotification } from '../contexts/NotificationContext';
import V2ShareModal from '../components/V2ShareModal';
import V2ReportEditModal from '../components/V2ReportEditModal';
import { compressImage } from '../utils/imageCompressor';

const KAKAO_MAP_SCRIPT_ID = 'kakao-map-sdk';

const loadKakaoMapScript = () => {
  return new Promise((resolve, reject) => {
    const existingScript = document.getElementById(KAKAO_MAP_SCRIPT_ID);
    
    const handleResolve = () => {
      window.kakao.maps.load(() => resolve(window.kakao));
    };

    if (window.kakao?.maps) {
      handleResolve();
      return;
    }

    if (existingScript) {
      existingScript.addEventListener('load', handleResolve);
      existingScript.addEventListener('error', reject);
      return;
    }

    const kakaoMapApiKey = process.env.REACT_APP_KAKAO_MAP_API_KEY;
    if (!kakaoMapApiKey) {
      reject(new Error('REACT_APP_KAKAO_MAP_API_KEY is missing.'));
      return;
    }

    const script = document.createElement('script');
    script.id = KAKAO_MAP_SCRIPT_ID;
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoMapApiKey}&autoload=false&libraries=services`;
    script.async = true;
    script.onload = handleResolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
};

const getBeanLabel = (beanType) => {
  if (beanType === 'SOY_BEAN') return '백태';
  if (beanType === 'BLACK_BEAN') return '서리태';
  if (beanType === 'OTHER_BEAN') return '기타';
  return beanType || '기타';
};

const formatPrice = (price) => {
  const numericPrice = Number(price);
  return Number.isFinite(numericPrice) ? `${numericPrice.toLocaleString()}원` : '가격 정보 없음';
};

const getSeasoningBadge = (preference) => {
  if (!preference) return null;
  const pref = String(preference).toUpperCase();
  switch (pref) {
    case 'SALT': return { label: '소금 🧂', color: 'bg-blue-100 text-blue-800 border-blue-200' };
    case 'SUGAR': return { label: '설탕 🍬', color: 'bg-pink-100 text-pink-800 border-pink-200' };
    case 'BOTH': return { label: '단짠 🧂🍬', color: 'bg-purple-100 text-purple-800 border-purple-200' };
    case 'NONE': return { label: '순정 🫘', color: 'bg-amber-100 text-amber-800 border-amber-200' };
    default: return null;
  }
};

const renderStarRating = (rating) => {
  const numRating = Math.round(Number(rating) || 0);
  const fullStars = Math.max(0, Math.min(5, numRating));
  const emptyStars = 5 - fullStars;

  return (
    <div className="flex items-center gap-0.5" title={`별점 ${numRating}점`}>
      {Array.from({ length: fullStars }).map((_, i) => (
        <span key={`full-${i}`} className="material-symbols-outlined text-base text-secondary" style={{ fontVariationSettings: "'FILL' 1" }}>
          star
        </span>
      ))}
      {Array.from({ length: emptyStars }).map((_, i) => (
        <span key={`empty-${i}`} className="material-symbols-outlined text-base text-outline-variant/30" style={{ fontVariationSettings: "'FILL' 0" }}>
          star
        </span>
      ))}
    </div>
  );
};

const V2RestaurantDetailPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { unread, openModal } = useNotification();
  const mapRef = useRef(null);
  const [restaurant, setRestaurant] = useState(null);
  const [isSaved, setIsSaved] = useState(false);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [togglingWishlist, setTogglingWishlist] = useState(false);
  const [visitId, setVisitId] = useState(null);
  const [comments, setComments] = useState([]);
  const [totalComments, setTotalComments] = useState(0);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Save Modal States
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [userRating, setUserRating] = useState(5);
  const [userMemo, setUserMemo] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);
  const [selectedImageFile, setSelectedImageFile] = useState(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
  const [isCompressing, setIsCompressing] = useState(false);
  const [enlargedImage, setEnlargedImage] = useState(null);

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast.error('이미지 파일만 업로드할 수 있습니다.');
      return;
    }

    // 스마트폰 고화질 원본(최대 30MB)까지 허용
    if (file.size > 30 * 1024 * 1024) {
      toast.error('이미지 크기는 최대 30MB까지 가능합니다.');
      return;
    }

    try {
      setIsCompressing(true);
      const compressed = await compressImage(file);
      setSelectedImageFile(compressed);
      const preview = URL.createObjectURL(compressed);
      setImagePreviewUrl(preview);
    } catch (err) {
      console.error('이미지 처리 실패:', err);
      toast.error('사진을 불러오는 중 오류가 발생했습니다.');
      // 실패 시 원본 사용 fallback
      setSelectedImageFile(file);
      const preview = URL.createObjectURL(file);
      setImagePreviewUrl(preview);
    } finally {
      setIsCompressing(false);
    }
  };

  const handleRemoveImage = () => {
    setSelectedImageFile(null);
    setIsCompressing(false);
    if (imagePreviewUrl) {
      URL.revokeObjectURL(imagePreviewUrl);
      setImagePreviewUrl(null);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const [visitNotes, setVisitNotes] = useState([]);
  const [loadingVisits, setLoadingVisits] = useState(false);
  const [showAllNotes, setShowAllNotes] = useState(false);

  // Share & Report Modal States
  const [showShareModal, setShowShareModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  const fetchComments = async () => {
    try {
      const response = await api.get(`/restaurants/${id}/comments`);
      setComments(response.data.data.content || []);
      setTotalComments(response.data.data.totalElements || 0);
    } catch (err) {
      console.error('Failed to fetch comments:', err);
    }
  };

  const fetchVisitNotes = async () => {
    try {
      setLoadingVisits(true);
      const response = await api.get(`/restaurants/${id}/visits`);
      setVisitNotes(response.data.data || []);
    } catch (err) {
      console.error('Failed to fetch visit notes:', err);
    } finally {
      setLoadingVisits(false);
    }
  };

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        setLoading(true);
        const resResponse = await api.get(`/restaurants/${id}`);
        const data = resResponse.data.data;
        setRestaurant(data);
        setIsSaved(Boolean(data.isSaved));
        setIsWishlisted(Boolean(data.isWishlisted));
        setVisitId(data.visitId);

        const params = new URLSearchParams(location.search);
        if (params.get('openReview') === 'true' && !data.isSaved && localStorage.getItem('token')) {
          setShowSaveModal(true);
        }
        await Promise.all([fetchComments(), fetchVisitNotes()]);
      } catch (err) {
        console.error('Failed to fetch restaurant detail:', err);
        setError('식당 정보를 불러오는 데 실패했습니다.');
      } finally {
        setLoading(false);
      }
    };

    fetchDetail();
  }, [id]);

  const handleToggleReview = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      toast.error('로그인이 필요한 서비스입니다.');
      navigate(`/v2/login?redirect=${encodeURIComponent(location.pathname)}`);
      return;
    }

    if (isSaved) {
      if (window.confirm('작성하신 리뷰를 삭제할까요?')) {
        try {
          await api.delete(`/visited-restaurants/${visitId}`);
          setIsSaved(false);
          setVisitId(null);
          await fetchVisitNotes();
          toast.success('리뷰가 삭제되었습니다.');
        } catch (err) {
          console.error('Failed to delete review:', err);
          toast.error('리뷰 삭제에 실패했습니다.');
        }
      }
      return;
    }

    // Open Review Modal
    setShowSaveModal(true);
    setUserRating(5);
    setUserMemo('');
    handleRemoveImage();
  };

  const handleToggleWishlist = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      toast.error('로그인이 필요한 서비스입니다.');
      navigate(`/v2/login?redirect=${encodeURIComponent(location.pathname)}`);
      return;
    }

    if (togglingWishlist) return;

    try {
      setTogglingWishlist(true);
      const res = await api.post(`/restaurants/${id}/wishlist`);
      if (res.data?.code === 0) {
        const nextWishlisted = Boolean(res.data.data?.isWishlisted);
        setIsWishlisted(nextWishlisted);
        toast.success(nextWishlisted ? '가고 싶은 곳에 저장했습니다! 🔖' : '가고 싶은 곳에서 해제했습니다.');
      }
    } catch (err) {
      console.error('Failed to toggle wishlist:', err);
      toast.error(err.response?.data?.message || '찜 처리에 실패했습니다.');
    } finally {
      setTogglingWishlist(false);
    }
  };

  const handleReviewSubmit = async () => {
    try {
      setSaving(true);
      const today = new Date().toISOString().split('T')[0];
      let uploadedImageUrl = null;

      if (selectedImageFile) {
        const formData = new FormData();
        formData.append('file', selectedImageFile);
        formData.append('folder', 'reviews');

        const uploadRes = await api.post('/images/upload', formData, {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        });

        if (uploadRes.data?.code === 0 && uploadRes.data?.data?.imageUrl) {
          uploadedImageUrl = uploadRes.data.data.imageUrl;
        } else {
          toast.error('이미지 업로드에 실패했습니다.');
          setSaving(false);
          return;
        }
      }

      await api.post('/visited-restaurants', {
        restaurantId: parseInt(id),
        visitDate: today,
        rating: userRating,
        memo: userMemo.trim() || null,
        imageUrl: uploadedImageUrl,
      });
      
      const wasWishlisted = isWishlisted;
      const resResponse = await api.get(`/restaurants/${id}`);
      const data = resResponse.data.data;
      setVisitId(data.visitId);
      setIsSaved(true);
      setIsWishlisted(Boolean(data.isWishlisted));
      await fetchVisitNotes();
      
      setShowSaveModal(false);
      handleRemoveImage();
      toast.success(
        wasWishlisted
          ? '리뷰가 등록되어 가고 싶은 곳에서 다녀온 곳으로 이동했습니다!'
          : '리뷰가 등록되었습니다!'
      );
    } catch (err) {
      console.error('Failed to save review:', err);
      toast.error(err.response?.data?.message || '리뷰 등록에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const handleCommentSubmit = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    const token = localStorage.getItem('token');
    if (!token) {
      toast.error('로그인이 필요한 서비스입니다.');
      navigate(`/v2/login?redirect=${encodeURIComponent(location.pathname)}`);
      return;
    }

    try {
      setSubmitting(true);
      await api.post(`/restaurants/${id}/comments`, { content: newComment });
      setNewComment('');
      toast.success('댓글이 등록되었습니다.');
      await fetchComments();
    } catch (err) {
      console.error('Failed to post comment:', err);
      toast.error('댓글 등록에 실패했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    if (!restaurant || !restaurant.latitude || !restaurant.longitude) return;

    const initMap = async () => {
      try {
        const kakao = await loadKakaoMapScript();
        const container = mapRef.current;
        if (!container) return;

        container.innerHTML = '';
        const options = {
          center: new kakao.maps.LatLng(restaurant.latitude, restaurant.longitude),
          level: 3,
        };
        const map = new kakao.maps.Map(container, options);
        
        const markerPosition = new kakao.maps.LatLng(restaurant.latitude, restaurant.longitude);
        const marker = new kakao.maps.Marker({
          position: markerPosition,
        });
        marker.setMap(map);
      } catch (err) {
        console.error('Failed to load Kakao Map:', err);
      }
    };

    initMap();
  }, [restaurant, loading]);

  if (loading) {
    return (
      <div className="v2-root bg-background min-h-screen flex items-center justify-center">
        <div className="text-primary font-bold">로딩 중...</div>
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="v2-root bg-background min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <div className="text-primary font-bold mb-4">{error || '식당을 찾을 수 없습니다.'}</div>
        <button onClick={() => navigate(-1)} className="bg-primary text-background px-6 py-2 rounded-full">뒤로 가기</button>
      </div>
    );
  }

  const beanTypes = restaurant.beanTypes?.length ? restaurant.beanTypes : [restaurant.beanType].filter(Boolean);
  const selling = restaurant.servesAllYear || (
    (() => {
      const currentMonth = new Date().getMonth() + 1;
      const start = restaurant.startMonth || 6;
      const end = restaurant.endMonth || 8;
      if (start <= end) {
        return currentMonth >= start && currentMonth <= end;
      }
      return currentMonth >= start || currentMonth <= end;
    })()
  );

  const kakaoMapLink = (restaurant.latitude && restaurant.longitude)
    ? `https://map.kakao.com/link/map/${encodeURIComponent(restaurant.name)},${restaurant.latitude},${restaurant.longitude}`
    : `https://map.kakao.com/link/search/${encodeURIComponent(restaurant.address || restaurant.name)}`;


  return (
    <div className="v2-root bg-background text-on-surface min-h-screen relative overflow-x-hidden">
      <title>{`${restaurant.name} | 콩국수 사전`}</title>
      <meta name="description" content={`${restaurant.name} - ${restaurant.address}. 콩 종류: ${beanTypes.map(getBeanLabel).join(', ')}. 가격: ${formatPrice(restaurant.price)}. 맛있는 콩국수 맛집 정보를 확인해 보세요!`} />
      <meta property="og:title" content={`${restaurant.name} | 콩국수 사전`} />
      <meta property="og:description" content={`${restaurant.name} - ${restaurant.address}. 콩 종류: ${beanTypes.map(getBeanLabel).join(', ')}`} />
      <meta property="og:url" content={`https://kong-guksu-dictionary.vercel.app/v2/restaurant/${id}`} />

      {/* TopAppBar */}
      <header className="fixed top-0 w-full z-50 bg-[#FDF9ED]/80 backdrop-blur-xl flex items-center justify-between px-6 py-4">
        <button 
          onClick={() => navigate(-1)}
          className="text-[#695E34] hover:bg-[#FCEBB6]/20 transition-colors active:scale-95 duration-200 p-2 rounded-full"
        >
          <span className="material-symbols-outlined">arrow_back</span>
        </button>
        <div className="flex items-center gap-2">
          <img src="/apple-touch-icon.png" alt="Icon" className="w-6 h-6 object-contain" />
          <h1 className="text-[#695E34] font-['Plus_Jakarta_Sans'] font-semibold text-lg tracking-tight">콩국수 전문점</h1>
        </div>
        <div className="flex items-center justify-end w-10">
          <button 
            onClick={openModal}
            className="relative w-10 h-10 rounded-full flex items-center justify-center text-[#695E34] hover:bg-[#695E34]/5 active:scale-95 transition-all"
          >
            <span className="material-symbols-outlined text-2xl">notifications</span>
            {unread && (
              <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-red-500 rounded-full border border-[#FDF9ED]" />
            )}
          </button>
        </div>
      </header>

      <main className="pt-20 pb-32 px-4 space-y-6 max-w-2xl mx-auto">
        {/* Title Section */}
        <section className="px-2 flex justify-between items-start">
          <div className="flex flex-col gap-1">
            <h2 className="text-primary font-bold text-4xl tracking-tight">{restaurant.name}</h2>
            {restaurant.averageRating > 0 && (
              <div className="flex items-center gap-1.5 mt-1">
                <span className="material-symbols-outlined text-secondary text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                <span className="text-secondary font-bold text-xl">{restaurant.averageRating.toFixed(1)}</span>
                <span className="text-tertiary text-sm font-medium ml-0.5">평점</span>
              </div>
            )}
          </div>
          <div className="flex flex-col items-center gap-1">
            <img 
              src={selling ? "/images/open.png" : "/images/closed.png"} 
              alt={selling ? "Open" : "Closed"} 
              className="w-10 h-10 object-contain"
            />
            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wide ${selling ? 'bg-secondary/10 text-secondary' : 'bg-outline-variant/10 text-outline-variant'}`}>
              {selling ? '콩국수 개시' : '시즌 종료'}
            </span>
          </div>
        </section>

        {/* Info Tags */}
        <section className="flex flex-wrap gap-2 px-2">
          {restaurant.servesAllYear && (
            <span className="bg-amber-100 text-amber-900 border border-amber-300 px-4 py-1.5 rounded-full text-sm font-bold flex items-center gap-1 shadow-xs">
              👑 개념업소 (사계절 판매)
            </span>
          )}
          {beanTypes.map(bean => (
            <span key={bean} className="bg-secondary-container text-on-secondary-container px-4 py-1.5 rounded-full text-sm font-semibold flex items-center gap-1">
              <span className="material-symbols-outlined text-[18px]">eco</span>
              {getBeanLabel(bean)}
            </span>
          ))}
          {(restaurant.servesAllYear || (restaurant.startMonth > 0 && restaurant.endMonth > 0)) && (
            <span className="bg-primary-container text-on-primary-container px-4 py-1.5 rounded-full text-sm font-semibold flex items-center gap-1">
              <span className="material-symbols-outlined text-[18px]">calendar_month</span>
              개시 월: {restaurant.servesAllYear ? '연중무휴' : `${restaurant.startMonth}월 ~ ${restaurant.endMonth}월`}
            </span>
          )}
        </section>

        {/* Action Row */}
        <section className="flex gap-2 px-2">
          <button 
            onClick={handleToggleReview}
            className={`flex-1 ${isSaved ? 'bg-secondary-container text-on-secondary-container' : 'bg-primary-container text-on-primary-container'} py-3.5 px-3 rounded-full font-bold text-sm flex items-center justify-center gap-1.5 hover:opacity-80 transition-opacity active:scale-95 duration-200 shadow-[0_10px_20px_rgba(105,94,52,0.05)]`}
          >
            <span 
              className="material-symbols-outlined text-[20px]"
              style={{ fontVariationSettings: `'FILL' ${isSaved ? 1 : 0}, 'wght' 600, 'GRAD' 0, 'opsz' 24` }}
            >
              rate_review
            </span>
            <span>{isSaved ? '리뷰 완료' : '리뷰 쓰기'}</span>
          </button>
          <button
            onClick={handleToggleWishlist}
            disabled={togglingWishlist}
            className={`flex-1 ${
              isWishlisted
                ? 'bg-rose-50 text-rose-600 border border-rose-200'
                : 'bg-surface-container-low text-primary border border-primary/10'
            } py-3.5 px-3 rounded-full font-bold text-sm flex items-center justify-center gap-1.5 hover:opacity-85 transition-all active:scale-95 duration-200 shadow-[0_10px_20px_rgba(105,94,52,0.05)] disabled:opacity-60`}
            title={isWishlisted ? '가고 싶은 곳 해제' : '가고 싶은 곳에 저장'}
          >
            <span
              className="material-symbols-outlined text-[20px]"
              style={{ fontVariationSettings: `'FILL' ${isWishlisted ? 1 : 0}, 'wght' 600, 'GRAD' 0, 'opsz' 24` }}
            >
              {isWishlisted ? 'bookmark_added' : 'bookmark_add'}
            </span>
            <span>{isWishlisted ? '찜 완료' : '가고 싶어요'}</span>
          </button>
          <button 
            onClick={() => setShowShareModal(true)}
            className="w-12 h-12 shrink-0 bg-surface-container-low text-primary rounded-full font-bold flex items-center justify-center hover:opacity-80 transition-opacity active:scale-95 duration-200 shadow-[0_10px_20px_rgba(105,94,52,0.05)] border border-primary/10 self-center"
            title="공유하기"
            aria-label="공유하기"
          >
            <span className="material-symbols-outlined text-[20px]">share</span>
          </button>
          <button 
            onClick={() => setShowReportModal(true)}
            className="w-12 h-12 shrink-0 bg-surface-container-low text-outline rounded-full font-bold flex items-center justify-center hover:opacity-80 transition-opacity active:scale-95 duration-200 shadow-[0_10px_20px_rgba(105,94,52,0.05)] border border-outline/10 self-center"
            title="식당 정보 수정 제보"
            aria-label="식당 정보 수정 제보"
          >
            <span className="material-symbols-outlined text-[20px]">flag</span>
          </button>
        </section>

        {/* Location & Hours */}
        <section className="space-y-4 px-2">
          <div ref={mapRef} className="w-full h-48 rounded-xl overflow-hidden shadow-sm bg-surface-container-highest relative">
          </div>
          <div className="space-y-2">
            <div className="flex items-start gap-3">
              <span className="material-symbols-outlined text-primary mt-1">location_on</span>
              <a 
                href={kakaoMapLink}
                target="_blank"
                rel="noopener noreferrer"
                className="group cursor-pointer block"
              >
                <div className="flex items-center gap-1">
                  <p className="font-semibold text-on-surface group-hover:text-primary transition-colors">{restaurant.address}</p>
                  <span className="material-symbols-outlined text-sm text-tertiary opacity-0 group-hover:opacity-100 transition-opacity">open_in_new</span>
                </div>
                {restaurant.roadAddress && <p className="text-tertiary text-sm group-hover:text-primary transition-colors">{restaurant.roadAddress}</p>}
              </a>
            </div>
          </div>
        </section>

        {/* Menu Section */}
        {restaurant.prices && restaurant.prices.length > 0 && (
          <section className="px-2 space-y-3">
            <h3 className="text-primary font-bold text-xl flex items-center gap-2">
              <span className="material-symbols-outlined">menu_book</span>
              메뉴
            </h3>
            <div className="bg-surface-container-low rounded-2xl overflow-hidden shadow-sm">
              {restaurant.prices.map((p, index) => {
                let beanIcon = "/images/other_bean_!28.png";
                if (p.beanType === 'SOY_BEAN') beanIcon = "/images/soy_bean_128.png";
                else if (p.beanType === 'BLACK_BEAN') beanIcon = "/images/black_bean_128.png";

                return (
                  <div 
                    key={p.beanType} 
                    className={`flex justify-between items-center px-6 py-4 ${index !== restaurant.prices.length - 1 ? 'border-b border-outline-variant/20' : ''}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-surface-container-highest flex items-center justify-center overflow-hidden">
                        <img src={beanIcon} alt={p.beanType} className="w-8 h-8 object-contain" />
                      </div>
                      <span className="font-bold text-on-surface">{getBeanLabel(p.beanType)} 콩국수</span>
                    </div>
                    <span className="font-black text-primary text-lg">{formatPrice(p.price)}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Saved User Memos & Reviews Section */}
        <section className="px-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-primary font-bold text-xl flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary">rate_review</span>
              리뷰
            </h3>
            <span className="text-tertiary text-xs font-semibold">
              총 {visitNotes.length}개
            </span>
          </div>

          {visitNotes.length === 0 ? (
            <div className="bg-surface-container-low rounded-2xl p-6 text-center text-tertiary space-y-2 border border-outline-variant/10">
              <span className="material-symbols-outlined text-3xl text-outline-variant">rate_review</span>
              <p className="text-sm font-medium">아직 등록된 리뷰가 없어요.</p>
              <p className="text-xs text-outline-variant">첫 번째 리뷰를 남겨보세요! 🌟</p>
            </div>
          ) : (
            <div className="space-y-3">
              {(showAllNotes ? visitNotes : visitNotes.slice(0, 3)).map((note) => (
                <div 
                  key={note.id} 
                  className="bg-surface-container-low rounded-2xl p-5 space-y-3 soy-shadow transition-all hover:bg-surface-container"
                >
                  <div className="flex justify-between items-center">
                    <div
                      onClick={(e) => {
                        if (note.userId) {
                          e.stopPropagation();
                          navigate(`/v2/users/${note.userId}/dictionary`);
                        }
                      }}
                      className={`flex items-center gap-3 ${note.userId ? 'cursor-pointer group/author' : ''}`}
                      title={note.userId ? `${note.nickname}님의 콩국수 사전 보기` : undefined}
                    >
                      <V2UserAvatar 
                        size={36} 
                        src={note.profileImageUrl}
                        seed={note.avatarSeed}
                        name={note.nickname} 
                        variant={note.avatarVariant || "beam"} 
                      />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-on-surface text-sm group-hover/author:text-primary group-hover/author:underline transition-colors">
                            {note.nickname}
                          </span>
                          {(() => {
                            const badge = getSeasoningBadge(note.seasoningPreference || note.seasoning_preference);
                            return badge ? (
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${badge.color}`}>
                                {badge.label}
                              </span>
                            ) : null;
                          })()}
                        </div>
                        {note.visitDate && (
                          <span className="text-[11px] text-tertiary">
                            {note.visitDate}
                          </span>
                        )}
                      </div>
                    </div>
                    {note.rating && renderStarRating(note.rating)}
                  </div>

                  {note.memo && note.memo.trim() && (
                    <div className="bg-background/80 rounded-xl p-3.5 text-sm font-medium text-on-surface border border-outline-variant/10 leading-relaxed flex items-start gap-2">
                      <span className="material-symbols-outlined text-tertiary text-lg shrink-0 mt-0.5">format_quote</span>
                      <p className="whitespace-pre-wrap">{note.memo}</p>
                    </div>
                  )}

                  {note.imageUrl ? (
                    <div className="pt-1">
                      <img
                        src={note.imageUrl}
                        alt="콩국수 인증샷"
                        onClick={() => setEnlargedImage(note.imageUrl)}
                        className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover cursor-pointer hover:opacity-90 hover:scale-[1.02] active:scale-95 transition-all shadow-xs border border-outline-variant/15"
                        title="클릭하여 원본 사진 보기"
                      />
                    </div>
                  ) : note.isImageBlinded ? (
                    <div className="pt-1">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-container-high/60 border border-outline-variant/20 text-on-surface-variant text-xs font-medium">
                        <span className="material-symbols-outlined text-sm text-outline">visibility_off</span>
                        <span>관리자에 의해 블라인드 처리된 이미지입니다</span>
                      </div>
                    </div>
                  ) : null}
                </div>
              ))}

              {visitNotes.length > 3 && (
                <button
                  onClick={() => setShowAllNotes(!showAllNotes)}
                  className="w-full py-3 rounded-2xl bg-surface-container-low text-primary font-bold text-sm hover:bg-surface-container transition-all flex items-center justify-center gap-1 border border-outline-variant/10 shadow-sm active:scale-[0.99]"
                >
                  <span>
                    {showAllNotes 
                      ? '리뷰 접기' 
                      : `더 많은 리뷰 보기 (+${visitNotes.length - 3}개)`}
                  </span>
                  <span className="material-symbols-outlined text-lg">
                    {showAllNotes ? 'keyboard_arrow_up' : 'keyboard_arrow_down'}
                  </span>
                </button>
              )}
            </div>
          )}
        </section>

        {/* Comments Section */}
        <section className="bg-surface-container-highest rounded-xl p-6 space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-primary font-bold text-xl">댓글</h3>
            <span className="text-tertiary text-sm font-medium">
              {totalComments === 0 ? '댓글 없음' : `댓글 ${totalComments}개`}
            </span>
          </div>

          <form onSubmit={handleCommentSubmit} className="space-y-3">
            <textarea
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-surface-container-lowest border-none focus:ring-2 focus:ring-primary text-sm min-h-[48px] h-[48px] resize-none soy-shadow transition-all flex items-center"
              placeholder="댓글을 입력하세요..."
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || !newComment.trim()}
                className="bg-primary text-background px-6 py-2.5 rounded-full text-sm font-bold active:scale-95 transition-all disabled:opacity-50 disabled:scale-100"
              >
                {submitting ? '등록 중...' : '댓글 등록'}
              </button>
            </div>
          </form>

          <div className="space-y-4 pt-2">
            {comments.length > 0 ? comments.map(comment => (
              <div key={comment.id} className="bg-surface-container-lowest p-4 shadow-sm rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <div
                    onClick={() => {
                      if (comment.userId) {
                        navigate(`/v2/users/${comment.userId}/dictionary`);
                      }
                    }}
                    className={`flex items-center gap-2 ${comment.userId ? 'cursor-pointer group/commenter' : ''}`}
                    title={comment.userId ? `${comment.nickname || '작성자'}님의 콩국수 사전 보기` : undefined}
                  >
                    <div className="w-8 h-8 rounded-full bg-white flex items-center justify-center overflow-hidden border border-surface-container shadow-sm">
                      <V2UserAvatar
                        size={32}
                        src={comment.profileImageUrl}
                        seed={comment.avatarSeed}
                        name={comment.nickname || 'anonymous'}
                        variant={comment.avatarVariant || 'beam'}
                      />
                    </div>
                    <span className="font-semibold text-sm group-hover/commenter:text-primary group-hover/commenter:underline transition-colors">
                      {comment.nickname || '익명'}
                    </span>
                    {(() => {
                      const badge = getSeasoningBadge(comment.seasoningPreference || comment.seasoning_preference);
                      return badge ? (
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${badge.color}`}>
                          {badge.label}
                        </span>
                      ) : null;
                    })()}
                  </div>
                  <span className="text-tertiary text-[11px]">{new Date(comment.createdAt).toLocaleDateString()}</span>
                </div>
                <p className="text-on-surface text-sm leading-relaxed">{comment.content}</p>
              </div>
            )) : (
              <div className="text-center py-8 text-tertiary text-sm italic bg-surface-container-lowest/50 rounded-lg">
                아직 작성된 댓글이 없습니다. 첫 번째 댓글의 주인공이 되어보세요!
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Review Modal */}
      {showSaveModal && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center px-4 pb-10 sm:pb-0 bg-black/40 backdrop-blur-sm animate-in fade-in duration-300">
          <div 
            className="w-full max-w-md bg-background rounded-[2.5rem] p-8 soy-shadow animate-in slide-in-from-bottom-10 duration-500"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-center mb-8">
              <h3 className="text-2xl font-bold text-primary tracking-tight">리뷰 쓰기</h3>
              <button onClick={() => setShowSaveModal(false)} className="text-tertiary p-2 hover:bg-surface-container-low rounded-full transition-colors">
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="space-y-8">
              {/* Rating */}
              <div className="space-y-4">
                <label className="text-sm font-bold text-tertiary uppercase tracking-wider block text-center">나의 별점</label>
                <div className="flex justify-center gap-2">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button 
                      key={star}
                      onClick={() => setUserRating(star)}
                      className="text-primary active:scale-90 transition-transform"
                    >
                      <span 
                        className="material-symbols-outlined text-4xl"
                        style={{ fontVariationSettings: `'FILL' ${star <= userRating ? 1 : 0}, 'wght' 600` }}
                      >
                        star
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Memo */}
              <div className="space-y-3">
                <label className="text-sm font-bold text-tertiary uppercase tracking-wider block">리뷰 내용 (선택)</label>
                <textarea
                  value={userMemo}
                  onChange={(e) => setUserMemo(e.target.value)}
                  className="w-full px-5 py-4 rounded-2xl bg-surface-container-low border-none focus:ring-2 focus:ring-primary text-sm min-h-[100px] resize-none soy-shadow transition-all"
                  placeholder="맛, 분위기, 콩물 등 솔직한 리뷰를 남겨주세요."
                />
              </div>

              {/* Photo Upload */}
              <div className="space-y-2">
                <label className="text-sm font-bold text-tertiary uppercase tracking-wider block">
                  콩국수 인증샷 (선택)
                </label>
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleImageChange}
                  accept="image/*"
                  className="hidden"
                  disabled={isCompressing || saving}
                />

                {imagePreviewUrl ? (
                  <div className="relative w-full h-40 rounded-2xl overflow-hidden group border border-outline-variant/20 shadow-xs bg-surface-container-low">
                    <img
                      src={imagePreviewUrl}
                      alt="리뷰 사진 미리보기"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={handleRemoveImage}
                      disabled={saving || isCompressing}
                      className="absolute top-2.5 right-2.5 w-8 h-8 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors backdrop-blur-xs shadow-md disabled:opacity-50"
                      title="사진 삭제"
                    >
                      <span className="material-symbols-outlined text-[18px]">close</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isCompressing || saving}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full py-3.5 px-4 rounded-2xl border-2 border-dashed border-outline-variant/30 hover:border-primary bg-surface-container-lowest hover:bg-surface-container-low/60 transition-all flex items-center justify-center gap-2 text-tertiary hover:text-primary font-bold text-sm group disabled:opacity-50"
                  >
                    {isCompressing ? (
                      <>
                        <span className="inline-block w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                        <span className="text-primary">사진 불러오는 중...</span>
                      </>
                    ) : (
                      <>
                        <span className="material-symbols-outlined text-2xl text-tertiary group-hover:text-primary transition-colors">add_photo_alternate</span>
                        <span>콩국수 인증샷 추가하기</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => {
                    setShowSaveModal(false);
                    handleRemoveImage();
                  }}
                  disabled={saving || isCompressing}
                  className="flex-1 py-4 rounded-full font-bold text-tertiary hover:bg-surface-container-low transition-colors disabled:opacity-50"
                >
                  취소
                </button>
                <button
                  onClick={handleReviewSubmit}
                  disabled={saving || isCompressing}
                  className="flex-1 bg-primary text-background py-4 rounded-full font-bold hover:opacity-90 active:scale-95 transition-all shadow-lg shadow-primary/20 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {saving ? (
                    <>
                      <span className="inline-block w-4 h-4 border-2 border-background border-t-transparent rounded-full animate-spin" />
                      <span>{selectedImageFile ? '사진 업로드 및 등록 중...' : '등록 중...'}</span>
                    </>
                  ) : (
                    '리뷰 등록'
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Enlarged Image Modal */}
      {enlargedImage && (
        <div 
          className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-in fade-in duration-200"
          onClick={() => setEnlargedImage(null)}
        >
          <div className="relative max-w-2xl max-h-[85vh] w-full flex items-center justify-center" onClick={(e) => e.stopPropagation()}>
            <img
              src={enlargedImage}
              alt="리뷰 인증샷 확대"
              className="max-w-full max-h-[80vh] rounded-2xl object-contain shadow-2xl"
            />
            <button
              onClick={() => setEnlargedImage(null)}
              className="absolute top-2 right-2 sm:-top-4 sm:-right-4 w-9 h-9 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-black/90 transition-colors shadow-lg"
              title="닫기"
            >
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>
        </div>
      )}

      {/* Share Modal */}
      <V2ShareModal 
        isOpen={showShareModal} 
        onClose={() => setShowShareModal(false)} 
        restaurant={restaurant} 
      />

      <V2ReportEditModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        restaurantId={parseInt(id)}
        restaurantName={restaurant.name}
      />

      {/* BottomNavBar */}
      <nav className="fixed bottom-0 left-0 w-full flex justify-around items-center px-4 pb-6 pt-3 bg-[#FDF9ED]/80 backdrop-blur-xl z-50 rounded-t-xl shadow-[0_-20px_40px_rgba(105,94,52,0.08)]">
        <FooterItem icon="leaderboard" label="랭킹" onClick={() => navigate('/v2/ranking')} />
        <FooterItem icon="dictionary" label="목록" onClick={() => navigate('/v2?view=list')} />
        <FooterItem icon="map" label="지도" onClick={() => navigate('/v2?view=map')} />
        <FooterItem icon="bookmark" label="나의 사전" onClick={() => {
          if (!isLoggedIn()) {
            toast.error('로그인이 필요한 서비스입니다.');
            navigate(`/v2/login?redirect=${encodeURIComponent(location.pathname)}`);
          } else {
            navigate('/v2/saved');
          }
        }} />
        <FooterItem icon="person" label="내 정보" onClick={() => {
          if (!isLoggedIn()) {
            navigate(`/v2/login?redirect=${encodeURIComponent(location.pathname)}`);
          } else {
            navigate('/v2/mypage');
          }
        }} />
      </nav>
    </div>
  );
};

const isLoggedIn = () => {
  const token = localStorage.getItem('token');
  const exp = localStorage.getItem('exp');
  if (!token || !exp) return false;

  const now = Math.floor(Date.now() / 1000);
  if (now >= Number(exp)) {
    localStorage.removeItem('token');
    localStorage.removeItem('exp');
    localStorage.removeItem('role');
    return false;
  }
  return true;
};

const FooterItem = ({ active = false, icon, label, onClick }) => (
  <button
    className={`flex flex-col items-center justify-center rounded-full active:scale-90 transition-all duration-300 ${
      active
        ? 'bg-primary-container text-primary px-5 py-2'
        : 'text-tertiary opacity-60 hover:bg-surface-container-low p-2'
    }`}
    onClick={onClick}
    type="button"
  >
    <span className="material-symbols-outlined" style={{ fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}>{icon}</span>
    <span className="font-label text-[10px] font-semibold tracking-wider uppercase">{label}</span>
  </button>
);

export default V2RestaurantDetailPage;
