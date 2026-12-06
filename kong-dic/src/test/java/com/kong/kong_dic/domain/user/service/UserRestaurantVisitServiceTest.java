package com.kong.kong_dic.domain.user.service;

import com.kong.kong_dic.common.exception.BaseException;
import com.kong.kong_dic.domain.image.service.ImageUploadService;
import com.kong.kong_dic.domain.restaurant.dto.RatingStatsDto;
import com.kong.kong_dic.domain.restaurant.entity.Restaurant;
import com.kong.kong_dic.domain.restaurant.repository.RestaurantRepository;
import com.kong.kong_dic.domain.user.dto.UserRestaurantVisitRequestDto;
import com.kong.kong_dic.domain.user.entity.User;
import com.kong.kong_dic.domain.user.entity.UserRestaurantVisit;
import com.kong.kong_dic.domain.user.exception.UserExceptionType;
import com.kong.kong_dic.domain.user.repository.UserRepository;
import com.kong.kong_dic.domain.user.repository.UserRestaurantVisitRepository;
import com.kong.kong_dic.domain.wishlist.repository.WishlistRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserRestaurantVisitServiceTest {

    @Mock
    private UserRestaurantVisitRepository visitRepository;

    @Mock
    private RestaurantRepository restaurantRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private ImageUploadService imageUploadService;

    @Mock
    private WishlistRepository wishlistRepository;

    @InjectMocks
    private UserRestaurantVisitService visitService;

    @Test
    @DisplayName("리뷰 삭제 성공 - 방문 기록 삭제, 별점 통계 갱신, R2 이미지 삭제 호출 확인")
    void deleteVisitedRestaurant_success() {
        String username = "testUser";
        Long visitId = 1L;
        Long restaurantId = 10L;
        String imageUrl = "https://pub-test.r2.dev/reviews/test.jpg";

        User user = User.builder().id(100L).username(username).build();
        Restaurant restaurant = Restaurant.builder().id(restaurantId).name("맛있는 콩국수").build();
        UserRestaurantVisit visit = UserRestaurantVisit.builder()
                .id(visitId)
                .user(user)
                .restaurant(restaurant)
                .imageUrl(imageUrl)
                .rating(5.0)
                .build();

        when(userRepository.findByUsername(username)).thenReturn(Optional.of(user));
        when(visitRepository.findById(visitId)).thenReturn(Optional.of(visit));
        when(visitRepository.findStatsByRestaurantId(restaurantId)).thenReturn(new RatingStatsDto(0L, 0.0));

        visitService.deleteVisitedRestaurant(username, visitId);

        verify(visitRepository, times(1)).delete(visit);
        verify(visitRepository, times(1)).flush();
        verify(visitRepository, times(1)).findStatsByRestaurantId(restaurantId);
        verify(restaurantRepository, times(1)).save(restaurant);
        verify(imageUploadService, times(1)).deleteImage(imageUrl);
    }

    @Test
    @DisplayName("리뷰 수정 성공 - 사진 교체 시 기존 R2 이미지 삭제 호출 및 별점 변경 시 통계 갱신")
    void updateVisitedRestaurant_replaceImageAndChangeRating_success() {
        String username = "testUser";
        Long visitId = 1L;
        Long restaurantId = 10L;
        String oldImageUrl = "https://pub-test.r2.dev/reviews/old.jpg";
        String newImageUrl = "https://pub-test.r2.dev/reviews/new.jpg";

        User user = User.builder().id(100L).username(username).build();
        Restaurant restaurant = Restaurant.builder().id(restaurantId).build();
        UserRestaurantVisit visit = UserRestaurantVisit.builder()
                .id(visitId)
                .user(user)
                .restaurant(restaurant)
                .imageUrl(oldImageUrl)
                .rating(3.0)
                .build();

        UserRestaurantVisitRequestDto request = UserRestaurantVisitRequestDto.builder()
                .restaurantId(restaurantId)
                .visitDate(LocalDate.now())
                .rating(5.0)
                .memo("새로운 메모")
                .imageUrl(newImageUrl)
                .build();

        when(userRepository.findByUsername(username)).thenReturn(Optional.of(user));
        when(visitRepository.findById(visitId)).thenReturn(Optional.of(visit));
        when(visitRepository.findStatsByRestaurantId(restaurantId)).thenReturn(new RatingStatsDto(1L, 5.0));

        visitService.updateVisitedRestaurant(username, request, visitId);

        assertThat(visit.getImageUrl()).isEqualTo(newImageUrl);
        assertThat(visit.getRating()).isEqualTo(5.0);
        assertThat(visit.getMemo()).isEqualTo("새로운 메모");

        verify(visitRepository, times(1)).save(visit);
        verify(visitRepository, times(1)).findStatsByRestaurantId(restaurantId);
        verify(restaurantRepository, times(1)).save(restaurant);
        verify(imageUploadService, times(1)).deleteImage(oldImageUrl);
    }

    @Test
    @DisplayName("리뷰 수정 실패 - 타인의 리뷰를 수정하려는 경우 FORBIDDEN 예외")
    void updateVisitedRestaurant_forbidden() {
        String username = "testUser";
        Long visitId = 1L;

        User owner = User.builder().id(100L).username("owner").build();
        User anotherUser = User.builder().id(200L).username(username).build();
        UserRestaurantVisit visit = UserRestaurantVisit.builder()
                .id(visitId)
                .user(owner)
                .build();

        UserRestaurantVisitRequestDto request = UserRestaurantVisitRequestDto.builder()
                .rating(4.0)
                .build();

        when(userRepository.findByUsername(username)).thenReturn(Optional.of(anotherUser));
        when(visitRepository.findById(visitId)).thenReturn(Optional.of(visit));

        assertThrows(BaseException.class, () -> visitService.updateVisitedRestaurant(username, request, visitId));
        verify(imageUploadService, never()).deleteImage(anyString());
    }

    @Test
    @DisplayName("리뷰 등록/수정 실패 - 허용 범위(0.5~5.0, 0.5 단위)를 벗어난 별점 입력 시 INVALID_INPUT 예외")
    void insertOrUpdateVisitedRestaurant_invalidRating_throwsException() {
        UserRestaurantVisitRequestDto tooHigh = UserRestaurantVisitRequestDto.builder()
                .restaurantId(1L)
                .rating(999999.0)
                .build();
        BaseException ex1 = assertThrows(BaseException.class,
                () -> visitService.insertVisitedRestaurant("testUser", tooHigh));
        assertThat(ex1.getExceptionType()).isEqualTo(UserExceptionType.INVALID_INPUT);

        UserRestaurantVisitRequestDto invalidStep = UserRestaurantVisitRequestDto.builder()
                .restaurantId(1L)
                .rating(3.3)
                .build();
        BaseException ex2 = assertThrows(BaseException.class,
                () -> visitService.updateVisitedRestaurant("testUser", invalidStep, 1L));
        assertThat(ex2.getExceptionType()).isEqualTo(UserExceptionType.INVALID_INPUT);

        verify(visitRepository, never()).save(any());
    }

    @Test
    @DisplayName("리뷰 등록 성공 - 가고 싶은 곳(찜)에 있던 식당이면 자동으로 찜 목록에서 제거한다")
    void insertVisitedRestaurant_removesFromWishlistAutomatically() {
        String username = "testUser";
        Long userId = 100L;
        Long restaurantId = 10L;

        User user = User.builder().id(userId).username(username).build();
        Restaurant restaurant = Restaurant.builder().id(restaurantId).name("진주집").build();
        UserRestaurantVisitRequestDto request = UserRestaurantVisitRequestDto.builder()
                .restaurantId(restaurantId)
                .visitDate(LocalDate.now())
                .rating(4.5)
                .memo("고소해요")
                .build();

        when(userRepository.findByUsername(username)).thenReturn(Optional.of(user));
        when(restaurantRepository.findById(restaurantId)).thenReturn(Optional.of(restaurant));
        when(visitRepository.findByUserIdAndRestaurantId(userId, restaurantId)).thenReturn(Optional.empty());
        when(visitRepository.findStatsByRestaurantId(restaurantId)).thenReturn(new RatingStatsDto(1L, 4.5));

        visitService.insertVisitedRestaurant(username, request);

        verify(visitRepository, times(1)).save(any(UserRestaurantVisit.class));
        verify(wishlistRepository, times(1)).deleteByUserIdAndRestaurantId(userId, restaurantId);
        verify(restaurantRepository, times(1)).save(restaurant);
    }
}
