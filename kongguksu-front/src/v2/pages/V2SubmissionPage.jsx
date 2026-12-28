import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { toast } from 'react-hot-toast';
import './V2Main.css';

const KAKAO_MAP_SCRIPT_ID = 'kakao-map-sdk-submission';
const SELECTED_PLACE_MAX_LEVEL = 4;

const getShortCategory = (categoryName) => {
  if (!categoryName) return '';
  const parts = categoryName.split('>').map((s) => s.trim()).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1] : '';
};

const V2SubmissionPage = () => {
  const navigate = useNavigate();
  const mapContainerRef = useRef(null);
  const markersRef = useRef([]);
  const selectedOverlayRef = useRef(null);
  const [map, setMap] = useState(null);
  const [searchKeyword, setSearchKeyword] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedPlaceId, setSelectedPlaceId] = useState(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isResultListOpen, setIsResultListOpen] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    startMonth: '',
    endMonth: '',
    isAllYear: false,
    dontKnowSeason: false,
    dontKnowPrice: false,
    latitude: '',
    longitude: '',
    prices: [{ beanType: '', price: '' }],
  });
  const [loading, setLoading] = useState(false);

  const loadKakaoMapScript = useCallback(() => {
    return new Promise((resolve, reject) => {
      if (window.kakao && window.kakao.maps) {
        window.kakao.maps.load(() => resolve(window.kakao));
        return;
      }

      const existingScript = document.getElementById(KAKAO_MAP_SCRIPT_ID);
      if (existingScript) {
        existingScript.addEventListener('load', () => {
          window.kakao.maps.load(() => resolve(window.kakao));
        });
        return;
      }

      const script = document.createElement('script');
      script.id = KAKAO_MAP_SCRIPT_ID;
      script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${process.env.REACT_APP_KAKAO_MAP_API_KEY}&autoload=false&libraries=services`;
      script.async = true;
      script.onload = () => {
        window.kakao.maps.load(() => resolve(window.kakao));
      };
      script.onerror = reject;
      document.head.appendChild(script);
    });
  }, []);

  useEffect(() => {
    const initMap = async () => {
      try {
        const kakao = await loadKakaoMapScript();
        const options = {
          center: new kakao.maps.LatLng(37.5665, 126.978),
          level: 4,
        };
        const mapInstance = new kakao.maps.Map(mapContainerRef.current, options);
        setMap(mapInstance);
      } catch (error) {
        console.error('Kakao Maps load failed:', error);
      }
    };
    initMap();

    return () => {
      markersRef.current.forEach((marker) => marker.setMap(null));
      markersRef.current = [];
      if (selectedOverlayRef.current) {
        selectedOverlayRef.current.setMap(null);
        selectedOverlayRef.current = null;
      }
    };
  }, [loadKakaoMapScript]);

  const handlePriceItemChange = (index, event) => {
    const { name, value } = event.target;
    const newPrices = [...formData.prices];
    newPrices[index][name] = value;
    setFormData((prev) => ({ ...prev, prices: newPrices }));
  };

  const handleAddPriceItem = () => {
    setFormData((prev) => ({
      ...prev,
      prices: [...prev.prices, { beanType: '', price: '' }],
    }));
  };

  const handleRemovePriceItem = (index) => {
    const newPrices = formData.prices.filter((_, i) => i !== index);
    setFormData((prev) => ({ ...prev, prices: newPrices }));
  };

  const handleSelectPlace = useCallback((place, mapInstance = map) => {
    if (!place || !mapInstance || !window.kakao?.maps) return;

    const position = new window.kakao.maps.LatLng(place.y, place.x);

    setSelectedPlaceId(place.id);
    setFormData((prev) => ({
      ...prev,
      address: place.address_name || place.road_address_name || '',
      name: place.place_name || '',
      latitude: place.y,
      longitude: place.x,
    }));

    if (selectedOverlayRef.current) {
      selectedOverlayRef.current.setMap(null);
      selectedOverlayRef.current = null;
    }

    const labelEl = document.createElement('div');
    labelEl.textContent = place.place_name || '';
    labelEl.style.cssText =
      'background:#695E34;color:#FDF9ED;font-size:11px;font-weight:800;padding:4px 10px;border-radius:9999px;border:2px solid #FFFFFF;box-shadow:0 4px 12px rgba(0,0,0,0.2);white-space:nowrap;pointer-events:none;';

    const overlay = new window.kakao.maps.CustomOverlay({
      map: mapInstance,
      position,
      content: labelEl,
      yAnchor: 2.6,
      zIndex: 5,
    });
    selectedOverlayRef.current = overlay;

    if (mapInstance.getLevel() > SELECTED_PLACE_MAX_LEVEL) {
      mapInstance.setLevel(SELECTED_PLACE_MAX_LEVEL, { anchor: position, animate: true });
    }
    mapInstance.panTo(position);
    toast.success(`"${place.place_name}" 정보가 입력되었습니다.`);
  }, [map]);

  const searchPlaces = () => {
    if (!searchKeyword.trim() || !map) return;

    const ps = new window.kakao.maps.services.Places();
    ps.keywordSearch(searchKeyword, (data, status) => {
      setHasSearched(true);

      markersRef.current.forEach((marker) => marker.setMap(null));
      markersRef.current = [];
      if (selectedOverlayRef.current) {
        selectedOverlayRef.current.setMap(null);
        selectedOverlayRef.current = null;
      }

      if (status !== window.kakao.maps.services.Status.OK || !data?.length) {
        setSearchResults([]);
        setSelectedPlaceId(null);
        toast.error('검색 결과가 없습니다.');
        return;
      }

      const newMarkers = [];
      const bounds = new window.kakao.maps.LatLngBounds();

      data.forEach((place) => {
        const position = new window.kakao.maps.LatLng(place.y, place.x);
        const marker = new window.kakao.maps.Marker({
          map,
          position,
          title: place.place_name,
        });

        window.kakao.maps.event.addListener(marker, 'click', () => {
          handleSelectPlace(place, map);
        });

        newMarkers.push(marker);
        bounds.extend(position);
      });

      markersRef.current = newMarkers;
      setSearchResults(data);
      setSelectedPlaceId(null);
      setIsResultListOpen(true);
      map.setBounds(bounds);
    });
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => {
      const next = { ...prev, [name]: type === 'checkbox' ? checked : value };
      
      // 상충되는 옵션 제어
      if (name === 'isAllYear' && checked) next.dontKnowSeason = false;
      if (name === 'dontKnowSeason' && checked) next.isAllYear = false;
      
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.latitude || !formData.longitude) {
      toast.error('지도를 통해 식당 위치를 먼저 선택해주세요.');
      return;
    }

    setLoading(true);
    const token = localStorage.getItem('token');
    console.log('### Submitting restaurant report. Token present:', !!token);

    try {
      const payload = {
        name: formData.name,
        address: formData.address,
        servesAllYear: formData.isAllYear,
        startMonth: (formData.isAllYear || formData.dontKnowSeason) ? 0 : parseInt(formData.startMonth),
        endMonth: (formData.isAllYear || formData.dontKnowSeason) ? 0 : parseInt(formData.endMonth),
        latitude: formData.latitude,
        longitude: formData.longitude,
        prices: formData.dontKnowPrice 
          ? [] 
          : formData.prices
            .map((item) => ({
              beanType: item.beanType,
              price: item.price ? parseInt(item.price) : 0,
            }))
            .filter((item) => item.beanType && item.price),
      };

      const res = await api.post('/restaurants/submissions', payload);

      if (res.data.code === 0) {
        toast.success('식당 제보가 성공적으로 접수되었습니다!');
        navigate('/v2');
      } else {
        toast.error(res.data.message || '제출에 실패했습니다.');
      }
    } catch (err) {
      toast.error('서버 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="v2-root bg-background min-h-screen pb-20 overflow-y-auto">
      {/* Header */}
      <header className="sticky top-0 w-full z-50 bg-[#FDF9ED]/80 backdrop-blur-xl flex items-center px-6 py-4">
        <button onClick={() => navigate(-1)} className="mr-4 text-primary p-1 active:scale-90 transition-transform">
          <span className="material-symbols-outlined text-2xl">arrow_back</span>
        </button>
        <div className="flex items-center gap-2">
          <img src="/apple-touch-icon.png" alt="Icon" className="w-8 h-8 object-contain" />
          <h1 className="text-xl font-black text-primary tracking-tight font-headline">식당 제보하기</h1>
        </div>
      </header>

      <main className="px-6 py-8 max-w-2xl mx-auto space-y-10 box-border">
        {/* Step 1: Location Search */}
        <section className="space-y-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-6 h-6 rounded-full bg-secondary text-white text-[10px] font-black flex items-center justify-center">1</span>
            <h2 className="text-lg font-black text-primary">식당 위치 찾기</h2>
          </div>
          <div className="relative">
            <input
              type="text"
              placeholder="식당 이름이나 주소를 검색해보세요"
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && searchPlaces()}
              className="w-full pl-6 pr-14 py-4 rounded-3xl bg-surface-container border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold placeholder-outline-variant"
            />
            <button
              onClick={searchPlaces}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 bg-secondary text-white rounded-full active:scale-95 transition-all"
            >
              <span className="material-symbols-outlined">search</span>
            </button>
          </div>
          <div ref={mapContainerRef} className="w-full h-64 rounded-[2rem] soy-shadow bg-surface-container-low overflow-hidden border-4 border-white"></div>
          <p className="text-xs text-outline font-medium px-2">💡 검색 결과 목록이나 지도 위의 핀을 클릭하면 식당 정보가 자동으로 입력됩니다.</p>

          {/* Search Results List */}
          {hasSearched && (
            <div className="bg-surface-container-lowest rounded-3xl soy-shadow border border-outline-variant/15 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
              <div className="flex items-center justify-between px-5 py-3.5 bg-surface-container-low/70 border-b border-outline-variant/10">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-secondary text-[18px]">format_list_bulleted</span>
                  <span className="text-xs font-black text-primary">
                    검색 결과 <span className="text-secondary">{searchResults.length}</span>건
                  </span>
                </div>
                {searchResults.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsResultListOpen((prev) => !prev)}
                    className="flex items-center gap-0.5 text-xs font-bold text-tertiary hover:text-primary transition-colors"
                  >
                    <span>{isResultListOpen ? '접기' : '펼치기'}</span>
                    <span className="material-symbols-outlined text-[16px]">
                      {isResultListOpen ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>
                )}
              </div>

              {searchResults.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-tertiary font-medium">
                  일치하는 장소가 없습니다. 식당 이름이나 지역명을 포함해 다시 검색해 보세요.
                </div>
              ) : isResultListOpen ? (
                <ul className="max-h-64 overflow-y-auto divide-y divide-outline-variant/10">
                  {searchResults.map((place, idx) => {
                    const isSelected = selectedPlaceId === place.id;
                    const shortCategory = getShortCategory(place.category_name);
                    const displayAddress = place.road_address_name || place.address_name;

                    return (
                      <li key={place.id || `${place.place_name}-${idx}`}>
                        <button
                          type="button"
                          onClick={() => handleSelectPlace(place)}
                          className={`w-full text-left px-5 py-3.5 flex items-start gap-3 transition-colors ${
                            isSelected
                              ? 'bg-secondary-container/40'
                              : 'hover:bg-surface-container-low/60 active:bg-surface-container-low'
                          }`}
                        >
                          <span
                            className={`mt-0.5 w-6 h-6 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 ${
                              isSelected
                                ? 'bg-secondary text-white'
                                : 'bg-surface-container text-primary'
                            }`}
                          >
                            {isSelected ? (
                              <span className="material-symbols-outlined text-[15px]">check</span>
                            ) : (
                              idx + 1
                            )}
                          </span>

                          <div className="flex-1 min-w-0 space-y-0.5">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-sm text-primary truncate">
                                {place.place_name}
                              </span>
                              {shortCategory && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-container text-tertiary shrink-0">
                                  {shortCategory}
                                </span>
                              )}
                              {isSelected && (
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-secondary text-white shrink-0">
                                  선택됨
                                </span>
                              )}
                            </div>
                            {displayAddress && (
                              <p className="text-xs text-tertiary truncate">{displayAddress}</p>
                            )}
                            {place.road_address_name && place.address_name && place.road_address_name !== place.address_name && (
                              <p className="text-[11px] text-outline/80 truncate">(지번) {place.address_name}</p>
                            )}
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : null}
            </div>
          )}
        </section>

        {/* Step 2: Form */}
        <form onSubmit={handleSubmit} className="space-y-8">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-6 h-6 rounded-full bg-secondary text-white text-[10px] font-black flex items-center justify-center">2</span>
            <h2 className="text-lg font-black text-primary">식당 상세 정보</h2>
          </div>

          <div className="space-y-6 bg-surface-container-lowest p-6 sm:p-8 rounded-[2.5rem] soy-shadow">
            <div className="space-y-2">
              <label className="text-xs font-bold text-outline uppercase ml-2">식당 이름</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                className="w-full px-6 py-4 rounded-2xl bg-surface-container-low border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold"
                placeholder="식당 이름을 확인해주세요"
                required
              />
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-outline uppercase ml-2">주소</label>
              <input
                type="text"
                name="address"
                value={formData.address}
                onChange={handleChange}
                className="w-full px-6 py-4 rounded-2xl bg-surface-container-low border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold"
                placeholder="상세 주소를 확인해주세요"
                required
              />
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex justify-between items-center px-2">
                <label className="text-xs font-bold text-outline uppercase">콩 종류 및 가격</label>
                <label className="flex items-center gap-2 cursor-pointer group">
                  <span className="text-[10px] font-bold text-outline group-hover:text-secondary transition-colors">가격 모름</span>
                  <div className="relative">
                    <input
                      type="checkbox"
                      name="dontKnowPrice"
                      checked={formData.dontKnowPrice}
                      onChange={handleChange}
                      className="sr-only"
                    />
                    <div className={`w-8 h-4 rounded-full transition-colors ${formData.dontKnowPrice ? 'bg-secondary' : 'bg-outline-variant'}`}></div>
                    <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${formData.dontKnowPrice ? 'translate-x-4' : 'translate-x-0'}`}></div>
                  </div>
                </label>
              </div>

              {!formData.dontKnowPrice ? (
                <div className="space-y-4">
                  {formData.prices.map((priceItem, index) => (
                    <div key={index} className="flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
                      <select
                        name="beanType"
                        value={priceItem.beanType}
                        onChange={(e) => handlePriceItemChange(index, e)}
                        className="flex-1 min-w-0 px-3 py-4 rounded-2xl bg-surface-container-low border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold text-xs sm:text-sm appearance-none"
                        required={!formData.dontKnowPrice}
                      >
                        <option value="">콩 종류</option>
                        <option value="SOY_BEAN">백태콩</option>
                        <option value="BLACK_BEAN">서리태</option>
                        <option value="OTHER_BEAN">기타콩</option>
                      </select>
                      <input
                        type="number"
                        name="price"
                        value={priceItem.price}
                        onChange={(e) => handlePriceItemChange(index, e)}
                        className="flex-1 min-w-0 px-4 py-4 rounded-2xl bg-surface-container-low border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold text-xs sm:text-sm"
                        placeholder="가격"
                        required={!formData.dontKnowPrice}
                      />
                      {formData.prices.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePriceItem(index)}
                          className="p-1.5 text-red-400 active:scale-90 transition-transform shrink-0"
                        >
                          <span className="material-symbols-outlined text-xl">remove_circle</span>
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={handleAddPriceItem}
                    className="w-full py-3 rounded-2xl border-2 border-dashed border-outline-variant text-outline hover:text-secondary hover:border-secondary transition-all flex items-center justify-center gap-2 font-bold text-sm"
                  >
                    <span className="material-symbols-outlined text-sm">add</span>
                    콩 종류 추가하기
                  </button>
                </div>
              ) : (
                <div className="py-4 px-6 rounded-2xl bg-surface-container-low/50 text-outline text-xs font-medium text-center italic">
                  가격 정보 없이 식당 위치만 제보합니다.
                </div>
              )}
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex justify-between items-center px-2">
                <label className="text-xs font-bold text-outline uppercase">개시 기간</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <span className="text-[10px] font-bold text-outline group-hover:text-secondary transition-colors">연중무휴</span>
                    <div className="relative">
                      <input
                        type="checkbox"
                        name="isAllYear"
                        checked={formData.isAllYear}
                        onChange={handleChange}
                        className="sr-only"
                      />
                      <div className={`w-8 h-4 rounded-full transition-colors ${formData.isAllYear ? 'bg-secondary' : 'bg-outline-variant'}`}></div>
                      <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${formData.isAllYear ? 'translate-x-4' : 'translate-x-0'}`}></div>
                    </div>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer group">
                    <span className="text-[10px] font-bold text-outline group-hover:text-secondary transition-colors">모름</span>
                    <div className="relative">
                      <input
                        type="checkbox"
                        name="dontKnowSeason"
                        checked={formData.dontKnowSeason}
                        onChange={handleChange}
                        className="sr-only"
                      />
                      <div className={`w-8 h-4 rounded-full transition-colors ${formData.dontKnowSeason ? 'bg-secondary' : 'bg-outline-variant'}`}></div>
                      <div className={`absolute top-0.5 left-0.5 w-3 h-3 bg-white rounded-full transition-transform ${formData.dontKnowSeason ? 'translate-x-4' : 'translate-x-0'}`}></div>
                    </div>
                  </label>
                </div>
              </div>
              
              {!formData.isAllYear && !formData.dontKnowSeason ? (
                <div className="flex items-center gap-3 px-2 animate-in fade-in">
                  <div className="flex-1">
                    <select
                      name="startMonth"
                      value={formData.startMonth}
                      onChange={handleChange}
                      className="w-full px-4 py-4 rounded-2xl bg-surface-container-low border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold text-center appearance-none"
                    >
                      <option value="">시작월</option>
                      {[...Array(12)].map((_, i) => (
                        <option key={i+1} value={i+1}>{i+1}월</option>
                      ))}
                    </select>
                  </div>
                  <span className="text-outline font-black shrink-0">~</span>
                  <div className="flex-1">
                    <select
                      name="endMonth"
                      value={formData.endMonth}
                      onChange={handleChange}
                      className="w-full px-4 py-4 rounded-2xl bg-surface-container-low border-none focus:ring-2 focus:ring-secondary text-on-surface font-bold text-center appearance-none"
                    >
                      <option value="">종료월</option>
                      {[...Array(12)].map((_, i) => (
                        <option key={i+1} value={i+1}>{i+1}월</option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : formData.dontKnowSeason ? (
                <div className="py-4 px-6 rounded-2xl bg-surface-container-low/50 text-outline text-xs font-medium text-center italic">
                  정확한 개시 기간을 나중에 보완할 수 있습니다.
                </div>
              ) : null}
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-5 rounded-3xl bg-primary text-background font-black text-lg soy-shadow active:scale-95 transition-all disabled:opacity-50"
          >
            {loading ? '제출 중...' : '식당 제보 완료하기'}
          </button>
        </form>
      </main>
    </div>
  );
};

export default V2SubmissionPage;
