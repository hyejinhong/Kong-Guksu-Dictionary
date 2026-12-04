package com.kong.kong_dic.domain.wishlist.repository;

import com.kong.kong_dic.domain.wishlist.entity.Wishlist;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface WishlistRepository extends JpaRepository<Wishlist, Long> {

    Optional<Wishlist> findByUserIdAndRestaurantId(Long userId, Long restaurantId);

    boolean existsByUserIdAndRestaurantId(Long userId, Long restaurantId);

    void deleteByUserIdAndRestaurantId(Long userId, Long restaurantId);

    void deleteAllByUserId(Long userId);

    long countByUserId(Long userId);

    long countByRestaurantId(Long restaurantId);

    @Query("SELECT w.restaurant.id FROM Wishlist w WHERE w.user.id = :userId")
    List<Long> findRestaurantIdsByUserId(@Param("userId") Long userId);

    @Query(value = "SELECT w FROM Wishlist w JOIN FETCH w.restaurant " +
            "WHERE w.user.id = :userId " +
            "ORDER BY w.createdAt DESC, w.id DESC",
            countQuery = "SELECT COUNT(w) FROM Wishlist w WHERE w.user.id = :userId")
    Page<Wishlist> findPageByUserId(@Param("userId") Long userId, Pageable pageable);
}
