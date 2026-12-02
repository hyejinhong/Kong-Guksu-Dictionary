package com.kong.kong_dic.domain.wishlist.dto;

import lombok.*;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WishlistToggleResponseDto {
    private Boolean isWishlisted;
    private Long wishlistCount;
}
