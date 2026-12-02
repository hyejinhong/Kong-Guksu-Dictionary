package com.kong.kong_dic.domain.wishlist.controller;

import com.kong.kong_dic.domain.auth.service.RefreshTokenService;
import com.kong.kong_dic.domain.restaurant.dto.RestaurantResponseDto;
import com.kong.kong_dic.domain.user.service.CustomUserDetailsService;
import com.kong.kong_dic.domain.wishlist.dto.WishlistRestaurantResponseDto;
import com.kong.kong_dic.domain.wishlist.dto.WishlistToggleResponseDto;
import com.kong.kong_dic.domain.wishlist.service.WishlistService;
import com.kong.kong_dic.global.config.SecurityConfig;
import com.kong.kong_dic.global.jwt.JwtProvider;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.jpa.mapping.JpaMetamodelMappingContext;
import org.springframework.http.MediaType;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.verify;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(WishlistController.class)
@Import(SecurityConfig.class)
class WishlistControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private JwtProvider jwtProvider;

    @MockitoBean
    private CustomUserDetailsService customUserDetailsService;

    @MockitoBean
    private AuthenticationConfiguration authenticationConfiguration;

    @MockitoBean
    private JpaMetamodelMappingContext jpaMetamodelMappingContext;

    @MockitoBean
    private RefreshTokenService refreshTokenService;

    @MockitoBean
    private WishlistService wishlistService;

    @TestConfiguration
    static class TestConfig {
        @Bean
        public CorsConfigurationSource corsConfigurationSource() {
            return new UrlBasedCorsConfigurationSource();
        }
    }

    @Test
    @DisplayName("식당 찜 토글 API 성공 테스트")
    @WithMockUser(username = "testUser", roles = "USER")
    void toggleWishlist_returnsToggleStatus() throws Exception {
        WishlistToggleResponseDto responseDto = WishlistToggleResponseDto.builder()
                .isWishlisted(true)
                .wishlistCount(3L)
                .build();

        given(wishlistService.toggleWishlist("testUser", 10L)).willReturn(responseDto);

        mockMvc.perform(post("/restaurants/10/wishlist")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.isWishlisted").value(true))
                .andExpect(jsonPath("$.data.wishlistCount").value(3));
    }

    @Test
    @DisplayName("내 가고 싶은 곳 목록 페이징 조회 API 성공 테스트")
    @WithMockUser(username = "testUser", roles = "USER")
    void getMyWishlist_returnsPagedWishlist() throws Exception {
        WishlistRestaurantResponseDto item = WishlistRestaurantResponseDto.builder()
                .id(1L)
                .restaurant(RestaurantResponseDto.builder()
                        .id(10L)
                        .name("진주회관")
                        .address("서울 중구")
                        .isWishlisted(true)
                        .build())
                .createdAt(LocalDateTime.now())
                .build();

        Page<WishlistRestaurantResponseDto> page = new PageImpl<>(List.of(item), PageRequest.of(0, 20), 1);
        given(wishlistService.getMyWishlist(eq("testUser"), any())).willReturn(page);

        mockMvc.perform(get("/wishlist")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data.content[0].restaurant.id").value(10))
                .andExpect(jsonPath("$.data.content[0].restaurant.name").value("진주회관"))
                .andExpect(jsonPath("$.data.content[0].restaurant.isWishlisted").value(true));
    }

    @Test
    @DisplayName("내 찜 식당 ID 목록 조회 API 성공 테스트")
    @WithMockUser(username = "testUser", roles = "USER")
    void getMyWishlistIds_returnsIds() throws Exception {
        given(wishlistService.getMyWishlistRestaurantIds("testUser")).willReturn(List.of(10L, 20L));

        mockMvc.perform(get("/wishlist/ids")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0))
                .andExpect(jsonPath("$.data[0]").value(10))
                .andExpect(jsonPath("$.data[1]").value(20));
    }

    @Test
    @DisplayName("식당 찜 해제 API 성공 테스트")
    @WithMockUser(username = "testUser", roles = "USER")
    void removeWishlist_returnsOk() throws Exception {
        mockMvc.perform(delete("/restaurants/10/wishlist")
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(0));

        verify(wishlistService).removeWishlist("testUser", 10L);
    }
}
