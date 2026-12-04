package com.kong.kong_dic.domain.wishlist.service;

import com.kong.kong_dic.common.exception.BaseException;
import com.kong.kong_dic.domain.restaurant.dto.RestaurantResponseDto;
import com.kong.kong_dic.domain.restaurant.entity.Restaurant;
import com.kong.kong_dic.domain.restaurant.exception.RestaurantExceptionType;
import com.kong.kong_dic.domain.restaurant.repository.RestaurantRepository;
import com.kong.kong_dic.domain.restaurant.service.RestaurantService;
import com.kong.kong_dic.domain.user.entity.User;
import com.kong.kong_dic.domain.user.exception.UserExceptionType;
import com.kong.kong_dic.domain.user.repository.UserRepository;
import com.kong.kong_dic.domain.user.repository.UserRestaurantVisitRepository;
import com.kong.kong_dic.domain.wishlist.dto.WishlistRestaurantResponseDto;
import com.kong.kong_dic.domain.wishlist.dto.WishlistToggleResponseDto;
import com.kong.kong_dic.domain.wishlist.entity.Wishlist;
import com.kong.kong_dic.domain.wishlist.repository.WishlistRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class WishlistService {

    private final WishlistRepository wishlistRepository;
    private final UserRepository userRepository;
    private final RestaurantRepository restaurantRepository;
    private final UserRestaurantVisitRepository visitRepository;

    @Transactional
    public WishlistToggleResponseDto toggleWishlist(String username, Long restaurantId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BaseException(UserExceptionType.USER_NOT_FOUND));

        Restaurant restaurant = restaurantRepository.findById(restaurantId)
                .orElseThrow(() -> new BaseException(RestaurantExceptionType.RESTAURANT_NOT_FOUND));

        Optional<Wishlist> existing = wishlistRepository.findByUserIdAndRestaurantId(user.getId(), restaurantId);
        boolean isWishlisted;

        if (existing.isPresent()) {
            wishlistRepository.delete(existing.get());
            wishlistRepository.flush();
            isWishlisted = false;
        } else {
            Wishlist wishlist = Wishlist.builder()
                    .user(user)
                    .restaurant(restaurant)
                    .build();
            wishlistRepository.save(wishlist);
            wishlistRepository.flush();
            isWishlisted = true;
        }

        long wishlistCount = wishlistRepository.countByRestaurantId(restaurantId);
        return WishlistToggleResponseDto.builder()
                .isWishlisted(isWishlisted)
                .wishlistCount(wishlistCount)
                .build();
    }

    @Transactional
    public void removeWishlist(String username, Long restaurantId) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BaseException(UserExceptionType.USER_NOT_FOUND));

        wishlistRepository.deleteByUserIdAndRestaurantId(user.getId(), restaurantId);
    }

    @Transactional(readOnly = true)
    public Page<WishlistRestaurantResponseDto> getMyWishlist(String username, Pageable pageable) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BaseException(UserExceptionType.USER_NOT_FOUND));

        Page<Wishlist> wishlistPage = wishlistRepository.findPageByUserId(user.getId(), pageable);

        List<Long> restaurantIds = wishlistPage.getContent().stream()
                .map(w -> w.getRestaurant().getId())
                .filter(Objects::nonNull)
                .distinct()
                .collect(Collectors.toList());

        Map<Long, String> imageMap = new HashMap<>();
        if (!restaurantIds.isEmpty()) {
            List<Object[]> rows = visitRepository.findLatestImageUrlsByRestaurantIds(restaurantIds);
            for (Object[] row : rows) {
                Long rId = (Long) row[0];
                String imageUrl = (String) row[1];
                imageMap.putIfAbsent(rId, imageUrl);
            }
        }

        return wishlistPage.map(wishlist -> {
            Restaurant restaurant = wishlist.getRestaurant();
            RestaurantResponseDto restaurantDto = RestaurantService.entityToResponseDto(
                    restaurant, null, null, imageMap.get(restaurant.getId()));
            restaurantDto.setIsWishlisted(true);

            return WishlistRestaurantResponseDto.builder()
                    .id(wishlist.getId())
                    .restaurant(restaurantDto)
                    .createdAt(wishlist.getCreatedAt())
                    .build();
        });
    }

    @Transactional(readOnly = true)
    public List<Long> getMyWishlistRestaurantIds(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BaseException(UserExceptionType.USER_NOT_FOUND));

        return wishlistRepository.findRestaurantIdsByUserId(user.getId());
    }
}
