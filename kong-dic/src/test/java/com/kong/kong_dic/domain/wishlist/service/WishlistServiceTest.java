package com.kong.kong_dic.domain.wishlist.service;

import com.kong.kong_dic.common.exception.BaseException;
import com.kong.kong_dic.domain.restaurant.entity.Restaurant;
import com.kong.kong_dic.domain.restaurant.repository.RestaurantRepository;
import com.kong.kong_dic.domain.user.entity.User;
import com.kong.kong_dic.domain.user.repository.UserRepository;
import com.kong.kong_dic.domain.user.repository.UserRestaurantVisitRepository;
import com.kong.kong_dic.domain.wishlist.dto.WishlistRestaurantResponseDto;
import com.kong.kong_dic.domain.wishlist.dto.WishlistToggleResponseDto;
import com.kong.kong_dic.domain.wishlist.entity.Wishlist;
import com.kong.kong_dic.domain.wishlist.repository.WishlistRepository;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

import java.time.LocalDateTime;
import java.util.Collections;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WishlistServiceTest {

    @Mock
    private WishlistRepository wishlistRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private RestaurantRepository restaurantRepository;

    @Mock
    private UserRestaurantVisitRepository visitRepository;

    @InjectMocks
    private WishlistService wishlistService;

    @Test
    @DisplayName("찜 토글 - 미등록 식당을 찜하면 저장되고 isWishlisted=true를 반환한다")
    void toggleWishlist_addsWhenNotExists() {
        User user = User.builder().id(1L).username("testUser").build();
        Restaurant restaurant = Restaurant.builder().id(10L).name("진주회관").build();

        when(userRepository.findByUsername("testUser")).thenReturn(Optional.of(user));
        when(restaurantRepository.findById(10L)).thenReturn(Optional.of(restaurant));
        when(wishlistRepository.findByUserIdAndRestaurantId(1L, 10L)).thenReturn(Optional.empty());
        when(wishlistRepository.countByRestaurantId(10L)).thenReturn(1L);

        WishlistToggleResponseDto result = wishlistService.toggleWishlist("testUser", 10L);

        assertThat(result.getIsWishlisted()).isTrue();
        assertThat(result.getWishlistCount()).isEqualTo(1L);
        verify(wishlistRepository, times(1)).save(any(Wishlist.class));
        verify(wishlistRepository, never()).delete(any());
    }

    @Test
    @DisplayName("찜 토글 - 이미 찜한 식당을 다시 누르면 삭제되고 isWishlisted=false를 반환한다")
    void toggleWishlist_removesWhenExists() {
        User user = User.builder().id(1L).username("testUser").build();
        Restaurant restaurant = Restaurant.builder().id(10L).name("진주회관").build();
        Wishlist existing = Wishlist.builder().id(99L).user(user).restaurant(restaurant).build();

        when(userRepository.findByUsername("testUser")).thenReturn(Optional.of(user));
        when(restaurantRepository.findById(10L)).thenReturn(Optional.of(restaurant));
        when(wishlistRepository.findByUserIdAndRestaurantId(1L, 10L)).thenReturn(Optional.of(existing));
        when(wishlistRepository.countByRestaurantId(10L)).thenReturn(0L);

        WishlistToggleResponseDto result = wishlistService.toggleWishlist("testUser", 10L);

        assertThat(result.getIsWishlisted()).isFalse();
        assertThat(result.getWishlistCount()).isEqualTo(0L);
        verify(wishlistRepository, times(1)).delete(existing);
        verify(wishlistRepository, never()).save(any());
    }

    @Test
    @DisplayName("찜 토글 실패 - 존재하지 않는 식당이면 예외가 발생한다")
    void toggleWishlist_restaurantNotFound_throwsException() {
        User user = User.builder().id(1L).username("testUser").build();
        when(userRepository.findByUsername("testUser")).thenReturn(Optional.of(user));
        when(restaurantRepository.findById(999L)).thenReturn(Optional.empty());

        assertThrows(BaseException.class, () -> wishlistService.toggleWishlist("testUser", 999L));
        verify(wishlistRepository, never()).save(any());
    }

    @Test
    @DisplayName("내 가고 싶은 곳 목록 조회 - 식당 대표 리뷰 이미지와 함께 페이징 반환한다")
    void getMyWishlist_returnsPagedRestaurantsWithLatestImages() {
        User user = User.builder().id(1L).username("testUser").build();
        Restaurant restaurant = Restaurant.builder()
                .id(10L)
                .name("여의도 진주집")
                .address("서울 영등포구")
                .build();
        Wishlist wishlist = Wishlist.builder()
                .id(5L)
                .user(user)
                .restaurant(restaurant)
                .createdAt(LocalDateTime.of(2026, 12, 1, 12, 0))
                .build();

        PageRequest pageable = PageRequest.of(0, 20);
        when(userRepository.findByUsername("testUser")).thenReturn(Optional.of(user));
        when(wishlistRepository.findPageByUserId(1L, pageable))
                .thenReturn(new PageImpl<>(List.of(wishlist), pageable, 1));
        when(visitRepository.findLatestImageUrlsByRestaurantIds(List.of(10L)))
                .thenReturn(Collections.singletonList(new Object[]{10L, "https://pub-test.r2.dev/reviews/kong.jpg"}));

        Page<WishlistRestaurantResponseDto> page = wishlistService.getMyWishlist("testUser", pageable);

        assertThat(page.getTotalElements()).isEqualTo(1);
        WishlistRestaurantResponseDto dto = page.getContent().get(0);
        assertThat(dto.getId()).isEqualTo(5L);
        assertThat(dto.getRestaurant().getName()).isEqualTo("여의도 진주집");
        assertThat(dto.getRestaurant().getImageUrl()).isEqualTo("https://pub-test.r2.dev/reviews/kong.jpg");
        assertThat(dto.getRestaurant().getIsWishlisted()).isTrue();
    }

    @Test
    @DisplayName("내 찜 식당 ID 목록 조회 성공")
    void getMyWishlistRestaurantIds_returnsIds() {
        User user = User.builder().id(1L).username("testUser").build();
        when(userRepository.findByUsername("testUser")).thenReturn(Optional.of(user));
        when(wishlistRepository.findRestaurantIdsByUserId(1L)).thenReturn(List.of(10L, 20L));

        List<Long> ids = wishlistService.getMyWishlistRestaurantIds("testUser");

        assertThat(ids).containsExactly(10L, 20L);
    }
}
