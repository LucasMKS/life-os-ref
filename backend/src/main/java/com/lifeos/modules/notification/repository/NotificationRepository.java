package com.lifeos.modules.notification.repository;

import com.lifeos.modules.notification.model.Notification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface NotificationRepository extends JpaRepository<Notification, String> {
    List<Notification> findAllByOrderByCreatedAtDesc();
    List<Notification> findTop10ByOrderByCreatedAtDesc();
    List<Notification> findByUserIdOrderByCreatedAtDesc(String userId);
    List<Notification> findTop10ByUserIdOrderByCreatedAtDesc(String userId);
    long countByReadFalse();
    long countByUserIdAndReadFalse(String userId);

    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update Notification n set n.read = true where n.userId = :userId and n.read = false")
    int markUnreadAsRead(@Param("userId") String userId);
}
