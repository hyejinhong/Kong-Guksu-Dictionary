package com.kong.kong_dic.domain.user.repository;

import com.kong.kong_dic.domain.restaurant.dto.RatingStatsDto;
import com.kong.kong_dic.domain.user.entity.UserRestaurantVisit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UserRestaurantVisitRepository extends JpaRepository<UserRestaurantVisit, Long> {
    List<UserRestaurantVisit> findByUserId(Long userId, Pageable pageable);
    void deleteByIdAndUserId(Long id, Long userId);

    @Query("SELECT urv FROM UserRestaurantVisit urv WHERE urv.user.id = :userId AND urv.restaurant.id = :restaurantId")
    Optional<UserRestaurantVisit> findByUserIdAndRestaurantId(@Param("userId") Long userId, @Param("restaurantId") Long restaurantId);

    @Query("SELECT new com.kong.kong_dic.domain.restaurant.dto.RatingStatsDto(COUNT(v), AVG(v.rating)) " +
            "FROM UserRestaurantVisit v WHERE v.restaurant.id = :restaurantId")
    RatingStatsDto findStatsByRestaurantId(@Param("restaurantId") Long restaurantId);

    @Query("SELECT urv FROM UserRestaurantVisit urv JOIN FETCH urv.user WHERE urv.restaurant.id = :restaurantId ORDER BY urv.visitDate DESC")
    List<UserRestaurantVisit> findByRestaurantIdOrderByVisitDateDesc(@Param("restaurantId") Long restaurantId);

    @Query(value = "SELECT urv FROM UserRestaurantVisit urv JOIN FETCH urv.user JOIN FETCH urv.restaurant " +
            "WHERE urv.memo IS NOT NULL AND LENGTH(TRIM(urv.memo)) > 0 " +
            "ORDER BY urv.visitDate DESC, urv.id DESC",
            countQuery = "SELECT COUNT(urv) FROM UserRestaurantVisit urv " +
            "WHERE urv.memo IS NOT NULL AND LENGTH(TRIM(urv.memo)) > 0")
    Page<UserRestaurantVisit> findRecentReviewsWithMemo(Pageable pageable);

    @Query("SELECT urv.restaurant.id, urv.imageUrl FROM UserRestaurantVisit urv " +
            "WHERE urv.restaurant.id IN :restaurantIds " +
            "AND urv.imageUrl IS NOT NULL AND LENGTH(TRIM(urv.imageUrl)) > 0 " +
            "AND (urv.isImageBlinded IS NULL OR urv.isImageBlinded = false) " +
            "ORDER BY urv.visitDate DESC, urv.id DESC")
    List<Object[]> findLatestImageUrlsByRestaurantIds(@Param("restaurantIds") List<Long> restaurantIds);

    long countByUserId(Long userId);

    @Query(value = "SELECT urv FROM UserRestaurantVisit urv JOIN FETCH urv.restaurant " +
            "WHERE urv.user.id = :userId " +
            "ORDER BY urv.visitDate DESC, urv.id DESC",
            countQuery = "SELECT COUNT(urv) FROM UserRestaurantVisit urv WHERE urv.user.id = :userId")
    Page<UserRestaurantVisit> findPageByUserId(@Param("userId") Long userId, Pageable pageable);

    @Query("SELECT urv.user.id, COUNT(urv) FROM UserRestaurantVisit urv WHERE urv.user.id IN :userIds GROUP BY urv.user.id")
    List<Object[]> countVisitsByUserIds(@Param("userIds") List<Long> userIds);

    @Query("SELECT urv.restaurant.id FROM UserRestaurantVisit urv WHERE urv.user.id = :userId")
    List<Long> findRestaurantIdsByUserId(@Param("userId") Long userId);

    boolean existsByImageUrl(String imageUrl);
    boolean existsByImageUrlAndIdNot(String imageUrl, Long id);
}
