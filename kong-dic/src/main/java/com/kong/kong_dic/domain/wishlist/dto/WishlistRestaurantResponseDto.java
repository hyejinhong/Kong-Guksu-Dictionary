package com.kong.kong_dic.domain.wishlist.dto;

import com.kong.kong_dic.domain.restaurant.dto.RestaurantResponseDto;
import lombok.*;

import java.time.LocalDateTime;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WishlistRestaurantResponseDto {
    private Long id;
    private RestaurantResponseDto restaurant;
    private LocalDateTime createdAt;
}
