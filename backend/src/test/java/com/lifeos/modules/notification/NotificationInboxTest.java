package com.lifeos.modules.notification;

import com.lifeos.core.security.UserContext;
import com.lifeos.modules.notification.controller.NotificationController;
import com.lifeos.modules.notification.repository.NotificationRepository;
import com.lifeos.modules.notification.service.NotificationService;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class NotificationInboxTest {
    private final NotificationRepository repository = mock(NotificationRepository.class);
    private final NotificationService service = new NotificationService(repository);
    private final NotificationController controller = new NotificationController(service);

    @AfterEach void clearUser() {
        UserContext.clear();
    }

    @Test void badgeReadsOnlyTheSignedInUsersCount() {
        UserContext.setUserId("alice");
        when(repository.countByUserIdAndReadFalse("alice")).thenReturn(12L);
        var response = controller.unreadCount();
        assertEquals(12L, response.getBody());
        assertEquals("no-store", response.getHeaders().getCacheControl());
        verify(repository).countByUserIdAndReadFalse("alice");
        verifyNoMoreInteractions(repository);
    }

    @Test void badgeRequiresAuthenticatedIdentity() {
        assertEquals(HttpStatus.UNAUTHORIZED, controller.unreadCount().getStatusCode());
        verifyNoInteractions(repository);
    }

    @Test void markAllUpdatesOnlyTheCurrentInboxWithoutFetchingItsContents() {
        UserContext.setUserId("alice");
        controller.markAllAsRead("bob");
        verify(repository).markUnreadAsRead("alice");
        verifyNoMoreInteractions(repository);
    }
}
