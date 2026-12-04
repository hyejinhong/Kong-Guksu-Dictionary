package com.kong.kong_dic.domain.user.service;

import com.kong.kong_dic.common.exception.BaseException;
import com.kong.kong_dic.domain.auth.exception.AuthExceptionType;
import com.kong.kong_dic.domain.auth.service.RefreshTokenService;
import com.kong.kong_dic.domain.follow.repository.FollowRepository;
import com.kong.kong_dic.domain.image.exception.ImageExceptionType;
import com.kong.kong_dic.domain.image.service.ImageUploadService;
import com.kong.kong_dic.domain.notification.repository.NotificationRepository;
import com.kong.kong_dic.domain.user.dto.*;
import com.kong.kong_dic.domain.user.entity.Role;
import com.kong.kong_dic.domain.user.entity.User;
import com.kong.kong_dic.domain.user.exception.UserExceptionType;
import com.kong.kong_dic.domain.user.repository.UserRepository;
import com.kong.kong_dic.domain.user.repository.UserRestaurantVisitRepository;
import com.kong.kong_dic.domain.user.util.NicknameGenerator;
import com.kong.kong_dic.domain.wishlist.repository.WishlistRepository;
import com.kong.kong_dic.global.security.SecurityAuditLogger;
import com.kong.kong_dic.global.service.EmailService;
import com.kong.kong_dic.global.service.RedisService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.transaction.Transactional;
import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.StringUtils;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.security.SecureRandom;
import java.sql.Date;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.TimeUnit;

@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final RedisService redisService;
    private final EmailService emailService;
    private final ImageUploadService imageUploadService;
    private final FollowRepository followRepository;
    private final UserRestaurantVisitRepository visitRepository;
    private final RefreshTokenService refreshTokenService;
    private final NotificationRepository notificationRepository;
    private final WishlistRepository wishlistRepository;

    private static final String EMAIL_VERIFICATION_PREFIX = "EV:";
    private static final String EMAIL_VERIFICATION_ATTEMPTS_PREFIX = "EV_ATTEMPTS:";
    private static final String EMAIL_COOLDOWN_PREFIX = "EMAIL_COOLDOWN:VERIFY:";
    private static final long EMAIL_VERIFICATION_EXPIRATION = 5; // 5 minutes
    private static final long EMAIL_COOLDOWN_SECONDS = 60; // 60 seconds
    private static final int MAX_VERIFICATION_ATTEMPTS = 5;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final Set<String> RESERVED_NICKNAMES = Set.of(
            "me", "admin", "administrator", "root", "system", "null", "undefined"
    );

    @EventListener(ApplicationReadyEvent.class)
    @Transactional
    public void backfillMissingPublicIds() {
        List<User> usersWithoutPublicId = userRepository.findAllByPublicIdIsNull();
        if (usersWithoutPublicId != null && !usersWithoutPublicId.isEmpty()) {
            for (User u : usersWithoutPublicId) {
                u.setPublicId(UUID.randomUUID().toString());
            }
            userRepository.saveAll(usersWithoutPublicId);
        }
    }

    public UserResponseDto getMyInfo(User user) {
        return UserResponseDto.builder()
                .username(user.getUsername())
                .nickname(user.getNickname())
                .registeredAt(user.getRegisteredAt())
                .modifiedAt(user.getModifiedAt())
                .build();
    }

    public void updateMyInfo(User user, UserUpdateRequestDto request) {
        if (!StringUtils.isEmpty(request.getNickname())) {
            String trimmedNickname = request.getNickname().trim();
            if (trimmedNickname.length() > 20 || RESERVED_NICKNAMES.contains(trimmedNickname.toLowerCase())) {
                throw new BaseException(UserExceptionType.INVALID_INPUT, "사용할 수 없는 닉네임입니다.");
            }
            user.setNickname(trimmedNickname);
        }
        boolean passwordChanged = false;
        if (!StringUtils.isEmpty(request.getPassword())) {
            if (request.getPassword().length() < 4) {
                throw new BaseException(UserExceptionType.INVALID_INPUT, "비밀번호는 4자 이상이어야 합니다.");
            }
            user.setPassword(passwordEncoder.encode(request.getPassword()));
            passwordChanged = true;
        }

        user.setModifiedAt(new Date(System.currentTimeMillis()));
        userRepository.save(user);

        if (passwordChanged && refreshTokenService != null) {
            refreshTokenService.deleteAllByUsername(user.getUsername());
        }
    }

    public String getRandomNickname() {
        return NicknameGenerator.generate();
    }

    /**
     * 현재 로그인된 사용자 정보를 조회
     * @param username JWT 토큰에서 추출된 사용자 ID (username)
     * @return UserProfileResponseDto
     */
    public UserProfileResponseDto getMyProfile(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BaseException(UserExceptionType.USER_NOT_FOUND));

        long followerCount = followRepository != null ? followRepository.countByFollowingId(user.getId()) : 0L;
        long followingCount = followRepository != null ? followRepository.countByFollowerId(user.getId()) : 0L;
        long visitedCount = visitRepository != null ? visitRepository.countByUserId(user.getId()) : 0L;

        return UserProfileResponseDto.of(user, followerCount, followingCount, visitedCount);
    }

    /**
     * 특정 사용자의 공개 프로필 및 사전 요약 정보를 조회 (publicId 기반)
     */
    public PublicUserProfileResponseDto getUserProfile(String targetPublicId, String currentUsername) {
        User targetUser = userRepository.findByPublicId(targetPublicId)
                .orElseThrow(() -> new BaseException(UserExceptionType.USER_NOT_FOUND));

        if (targetUser.isWithdrawn()) {
            throw new BaseException(UserExceptionType.USER_NOT_FOUND, "탈퇴한 사용자입니다.");
        }

        Long targetUserId = targetUser.getId();
        long visitedCount = visitRepository != null ? visitRepository.countByUserId(targetUserId) : 0L;
        long followerCount = followRepository != null ? followRepository.countByFollowingId(targetUserId) : 0L;
        long followingCount = followRepository != null ? followRepository.countByFollowerId(targetUserId) : 0L;

        boolean isFollowing = false;
        boolean isMe = false;

        if (currentUsername != null && !currentUsername.isBlank()) {
            Optional<User> currentUserOpt = userRepository.findByUsername(currentUsername);
            if (currentUserOpt.isPresent()) {
                User currentUser = currentUserOpt.get();
                isMe = currentUser.getId().equals(targetUserId);
                if (!isMe && followRepository != null) {
                    isFollowing = followRepository.existsByFollowerIdAndFollowingId(currentUser.getId(), targetUserId);
                }
            }
        }

        return PublicUserProfileResponseDto.of(
                targetUser,
                visitedCount,
                followerCount,
                followingCount,
                isFollowing,
                isMe
        );
    }

    /**
     * 사용자 정보 수정 (닉네임, 비밀번호).
     * @param username JWT 토큰에서 추출된 사용자 ID
     * @param request 수정 요청 DTO
     * @return UserProfileResponseDto (수정된 정보)
     */
    @Transactional
    public UserProfileResponseDto updateMyProfile(String username, UserProfileUpdateRequestDto request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BaseException(UserExceptionType.USER_NOT_FOUND));

        // 1. 닉네임 수정 (값이 있을 경우에만)
        String newNickname = request.getNickname();
        if (newNickname != null && !newNickname.isBlank()) {
            String trimmedNickname = newNickname.trim();
            if (trimmedNickname.length() > 20 || RESERVED_NICKNAMES.contains(trimmedNickname.toLowerCase())) {
                throw new BaseException(UserExceptionType.INVALID_INPUT, "사용할 수 없는 닉네임입니다.");
            }
            if (!user.getNickname().equals(trimmedNickname) && userRepository.existsByNickname(trimmedNickname)) {
                throw new BaseException(UserExceptionType.DUPLICATED_NICKNAME);
            }
            user.setNickname(trimmedNickname);
        }

        // 2. 비밀번호 수정 로직 (새 비밀번호가 제공된 경우)
        boolean passwordChanged = false;
        if (request.getNewPassword() != null && !request.getNewPassword().isBlank()) {
            if (request.getNewPassword().length() < 4) {
                throw new BaseException(UserExceptionType.INVALID_INPUT, "새 비밀번호는 4자 이상이어야 합니다.");
            }
            if (request.getCurrentPassword() == null || request.getCurrentPassword().isBlank()) {
                throw new BaseException(UserExceptionType.INVALID_INPUT, "비밀번호 변경을 위해 현재 비밀번호를 입력해야 합니다.");
            }

            // 현재 비밀번호 일치 확인
            if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPassword())) {
                throw new BadCredentialsException("현재 비밀번호가 일치하지 않습니다.");
            }

            // 새 비밀번호 해싱 후 저장
            String hashedNewPassword = passwordEncoder.encode(request.getNewPassword());
            user.setPassword(hashedNewPassword);
            passwordChanged = true;
        }

        // 3. 아바타 정보 수정
        if (request.getAvatarVariant() != null && !request.getAvatarVariant().isBlank()) {
            user.setAvatarVariant(request.getAvatarVariant());
        }
        if (request.getAvatarSeed() != null && !request.getAvatarSeed().isBlank()) {
            user.setAvatarSeed(request.getAvatarSeed());
        }

        // 4. 프로필 이미지 수정
        if (Boolean.TRUE.equals(request.getResetProfileImage()) || (request.getProfileImageUrl() != null && request.getProfileImageUrl().isBlank())) {
            // 프로필 이미지 초기화 (기본 그래픽 아바타 사용)
            String oldProfileUrl = user.getProfileImageUrl();
            user.setProfileImageUrl(null);
            if (oldProfileUrl != null && !oldProfileUrl.isBlank()
                    && !userRepository.existsByProfileImageUrlAndIdNot(oldProfileUrl, user.getId())) {
                imageUploadService.deleteImage(oldProfileUrl);
            }
        } else if (request.getProfileImageUrl() != null && !request.getProfileImageUrl().isBlank()) {
            String newProfileUrl = request.getProfileImageUrl().trim();
            imageUploadService.validateImageUrl(newProfileUrl, "profiles");

            // 다른 유저가 이미 사용 중인 프로필 이미지 URL 도용 차단 (IDOR 방지)
            if (userRepository.existsByProfileImageUrlAndIdNot(newProfileUrl, user.getId())) {
                throw new BaseException(ImageExceptionType.INVALID_IMAGE_URL);
            }

            String oldProfileUrl = user.getProfileImageUrl();
            user.setProfileImageUrl(newProfileUrl);
            if (oldProfileUrl != null && !oldProfileUrl.equals(newProfileUrl)
                    && !userRepository.existsByProfileImageUrlAndIdNot(oldProfileUrl, user.getId())) {
                imageUploadService.deleteImage(oldProfileUrl);
            }
        }

        // 5. 간/양념 취향 수정
        if (request.getSeasoningPreference() != null) {
            user.setSeasoningPreference(request.getSeasoningPreference());
        }

        User updatedUser = userRepository.save(user);
        if (passwordChanged && refreshTokenService != null) {
            refreshTokenService.deleteAllByUsername(user.getUsername());
        }
        return UserProfileResponseDto.of(updatedUser);
    }

    public void sendVerificationCode(String username, EmailVerificationRequestDto request) throws Exception {
        userRepository.findByUsername(username)
                .orElseThrow(() -> new BaseException(UserExceptionType.USER_NOT_FOUND));

        if (userRepository.existsByEmail(request.getEmail())) {
            throw new BaseException(AuthExceptionType.DUPLICATED_EMAIL);
        }

        String cooldownKey = EMAIL_COOLDOWN_PREFIX + request.getEmail();
        if (redisService.getData(cooldownKey) != null) {
            throw new BaseException(AuthExceptionType.EMAIL_SEND_TOO_FREQUENT);
        }

        String code = String.format("%06d", SECURE_RANDOM.nextInt(1000000));

        redisService.deleteData(EMAIL_VERIFICATION_ATTEMPTS_PREFIX + request.getEmail());
        redisService.setData(
                EMAIL_VERIFICATION_PREFIX + request.getEmail(),
                code,
                EMAIL_VERIFICATION_EXPIRATION,
                TimeUnit.MINUTES
        );
        redisService.setData(
                cooldownKey,
                "1",
                EMAIL_COOLDOWN_SECONDS,
                TimeUnit.SECONDS
        );

        emailService.sendVerificationEmail(request.getEmail(), code);
    }

    @Transactional
    public UserProfileResponseDto verifyAndRegisterEmail(String username, EmailRegisterRequestDto request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BaseException(UserExceptionType.USER_NOT_FOUND));

        String email = request.getEmail();
        String codeKey = EMAIL_VERIFICATION_PREFIX + email;
        String attemptsKey = EMAIL_VERIFICATION_ATTEMPTS_PREFIX + email;

        String savedCode = redisService.getData(codeKey);
        if (savedCode == null) {
            throw new BaseException(AuthExceptionType.INVALID_VERIFICATION_CODE);
        }

        if (!savedCode.equals(request.getCode())) {
            long attempts = redisService.incrementWithExpire(attemptsKey, EMAIL_VERIFICATION_EXPIRATION, TimeUnit.MINUTES);
            if (attempts >= MAX_VERIFICATION_ATTEMPTS) {
                redisService.deleteData(codeKey);
                redisService.deleteData(attemptsKey);
            }
            throw new BaseException(AuthExceptionType.INVALID_VERIFICATION_CODE);
        }

        user.setEmail(email);
        User updatedUser = userRepository.save(user);

        redisService.deleteData(codeKey);
        redisService.deleteData(attemptsKey);

        return UserProfileResponseDto.of(updatedUser);
    }

    /**
     * 기존 회원 약관 및 개인정보 처리방침 동의 기록
     */
    @Transactional
    public UserProfileResponseDto agreeTerms(String username) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BaseException(UserExceptionType.USER_NOT_FOUND));

        user.agreeTerms();
        User savedUser = userRepository.save(user);

        long followerCount = followRepository != null ? followRepository.countByFollowingId(savedUser.getId()) : 0L;
        long followingCount = followRepository != null ? followRepository.countByFollowerId(savedUser.getId()) : 0L;
        long visitedCount = visitRepository != null ? visitRepository.countByUserId(savedUser.getId()) : 0L;

        return UserProfileResponseDto.of(savedUser, followerCount, followingCount, visitedCount);
    }

    /**
     * 회원 탈퇴 (개인정보 즉시 익명화·파기 및 작성한 리뷰/댓글은 '탈퇴한 사용자'로 유지)
     */
    @Transactional
    public void withdrawAccount(String username, String password, HttpServletRequest request) {
        User user = userRepository.findByUsername(username)
                .orElseThrow(() -> new BaseException(UserExceptionType.USER_NOT_FOUND));

        if (user.getRole() == Role.ADMIN) {
            throw new BaseException(UserExceptionType.FORBIDDEN, "관리자 계정은 직접 탈퇴할 수 없습니다.");
        }

        if (password == null || password.isBlank()) {
            throw new BaseException(UserExceptionType.INVALID_INPUT, "본인 확인을 위해 비밀번호를 입력해주세요.");
        }

        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new BaseException(UserExceptionType.INVALID_INPUT, "비밀번호가 일치하지 않습니다.");
        }

        String oldUsername = user.getUsername();
        String oldProfileUrl = user.getProfileImageUrl();

        // 팔로우 관계, 수신 알림 및 찜(위시리스트) 정리
        if (followRepository != null) {
            followRepository.deleteAllByUserId(user.getId());
        }
        if (notificationRepository != null) {
            notificationRepository.deleteAllByReceiverId(user.getId());
        }
        if (wishlistRepository != null) {
            wishlistRepository.deleteAllByUserId(user.getId());
        }

        // 개인정보 익명화 및 계정 비활성화
        String anonymizedUsername = "withdrawn_" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String encodedRandomPassword = passwordEncoder.encode(UUID.randomUUID().toString());
        user.withdraw(anonymizedUsername, encodedRandomPassword);
        userRepository.save(user);

        // Redis 내 기존 Refresh Token 전량 폐기
        if (refreshTokenService != null) {
            refreshTokenService.deleteAllByUsername(oldUsername);
        }

        // Cloudflare R2 프로필 이미지 삭제 (고아 객체 방지)
        if (oldProfileUrl != null && !oldProfileUrl.isBlank() && imageUploadService != null
                && !userRepository.existsByProfileImageUrlAndIdNot(oldProfileUrl, user.getId())) {
            imageUploadService.deleteImage(oldProfileUrl);
        }

        SecurityAuditLogger.logInfo("ACCOUNT_WITHDRAWN", oldUsername, request, "User withdrew and personal data anonymized");
    }
}
