package com.lifeos.modules.notes;

import com.lifeos.core.security.UserContext;
import com.lifeos.modules.notes.model.QuickNote;
import com.lifeos.modules.notes.repository.QuickNoteRepository;
import com.lifeos.modules.notes.service.QuickNoteService;
import java.nio.file.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class AttachmentTest {
    private final QuickNoteRepository repo = mock(QuickNoteRepository.class);
    private final QuickNoteService service = new QuickNoteService(repo, null);

    @Test void identityComesFromToken() {
        UserContext.setUserId("owner");
        try {
            assertEquals("owner", UserContext.resolveUserId("other"));
        } finally {
            UserContext.clear();
        }
    }

    @Test void onlyOwnerCanRead(@TempDir Path dir) throws Exception {
        ReflectionTestUtils.setField(service, "uploadDir", dir.toString());
        Path file = Files.createFile(dir.resolve(UUID.randomUUID() + "_test.jpg"));
        QuickNote note = QuickNote.builder().userId("owner")
                .imageUrl("https://example.org/api/v1/notes/uploads/" + file.getFileName()).build();
        when(repo.findById("note")).thenReturn(Optional.of(note));
        assertEquals(file, service.attachment("owner", "note"));
        assertThrows(NoSuchElementException.class, () -> service.attachment("other", "note"));
        assertThrows(NoSuchElementException.class, () -> service.attachment(null, "note"));
        assertThrows(ResponseStatusException.class, () -> service.createNoteWithImage("other", note, null));
        note.setImageUrl("/api/v1/notes/uploads/../test.jpg");
        assertThrows(NoSuchElementException.class, () -> service.attachment("owner", "note"));
    }
}
