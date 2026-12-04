package com.kong.kong_dic.domain.wishlist.controller;

import com.kong.kong_dic.common.response.BaseResponse;
import com.kong.kong_dic.domain.wishlist.dto.WishlistRestaurantResponseDto;
import com.kong.kong_dic.domain.wishlist.dto.WishlistToggleResponseDto;
import com.kong.kong_dic.domain.wishlist.service.WishlistService;
import com.kong.kong_dic.global.annotation.AuthUser;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
public class WishlistController {

    private final WishlistService wishlistService;

    /**
     * 식당 찜하기 / 찜 해제 토글 API
     */
    @PostMapping("/restaurants/{restaurantId}/wishlist")
    public ResponseEntity<BaseResponse<WishlistToggleResponseDto>> toggleWishlist(
            @AuthUser UserDetails userDetails,
            @PathVariable Long restaurantId) {
        WishlistToggleResponseDto result = wishlistService.toggleWishlist(userDetails.getUsername(), restaurantId);
        String message = Boolean.TRUE.equals(result.getIsWishlisted())
                ? "가고 싶은 곳에 저장했습니다."
                : "가고 싶은 곳에서 삭제했습니다.";
        return ResponseEntity.ok(BaseResponse.success(message, result));
    }

    /**
     * 식당 찜 해제 API
     */
    @DeleteMapping("/restaurants/{restaurantId}/wishlist")
    public ResponseEntity<BaseResponse<Void>> removeWishlist(
            @AuthUser UserDetails userDetails,
            @PathVariable Long restaurantId) {
        wishlistService.removeWishlist(userDetails.getUsername(), restaurantId);
        return ResponseEntity.ok(BaseResponse.success("가고 싶은 곳에서 삭제했습니다.", null));
    }

    /**
     * 내가 찜한(가고 싶은) 식당 목록 페이징 조회 API
     */
    @GetMapping("/wishlist")
    public ResponseEntity<BaseResponse<Page<WishlistRestaurantResponseDto>>> getMyWishlist(
            @AuthUser UserDetails userDetails,
            @PageableDefault(size = 20, sort = "createdAt", direction = Sort.Direction.DESC) Pageable pageable) {
        return ResponseEntity.ok(BaseResponse.success(wishlistService.getMyWishlist(userDetails.getUsername(), pageable)));
    }

    /**
     * 내가 찜한 식당 ID 목록 조회 API (지도/목록 뱃지 표시용)
     */
    @GetMapping("/wishlist/ids")
    public ResponseEntity<BaseResponse<List<Long>>> getMyWishlistIds(
            @AuthUser UserDetails userDetails) {
        return ResponseEntity.ok(BaseResponse.success(wishlistService.getMyWishlistRestaurantIds(userDetails.getUsername())));
    }
}
