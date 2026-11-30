package com.nexocampo.modules.identity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class UserProfileServiceTest {

    private final PhoneNumberService phoneNumberService = mock(PhoneNumberService.class);
    private final UserRepository userRepository = mock(UserRepository.class);
    private final UserProfileService service = new UserProfileService(phoneNumberService, userRepository);
    private User user;

    @BeforeEach
    void setUp() {
        user = new User();
        user.setName("Ana");
        user.setEmail("Ana@Example.com");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void updatesNameAndPhoneButNeverEmail() {
        when(phoneNumberService.normalizeForSms("(43) 99876-5432", false)).thenReturn("+5543998765432");

        UserProfileService.ProfileResponse response = service.update(
                user, new UserProfileService.ProfileRequest("  Ana Souza ", "(43) 99876-5432"));

        assertThat(response.nome()).isEqualTo("Ana Souza");
        assertThat(response.telefone()).isEqualTo("+5543998765432");
        assertThat(response.email()).isEqualTo("ana@example.com");
        assertThat(response.contaGoogle()).isFalse();
    }

    @Test
    void keepsTheStoredSmsPreferenceWhenValidatingThePhone() {
        user.setSmsNotificationsEnabled(true);
        when(phoneNumberService.normalizeForSms(null, true))
                .thenThrow(new IllegalArgumentException("Informe um telefone válido para ativar notificações por SMS"));

        assertThatThrownBy(() -> service.update(user, new UserProfileService.ProfileRequest("Ana", null)))
                .isInstanceOf(IllegalArgumentException.class);
        verify(userRepository, never()).save(any());
        assertThat(user.getName()).isEqualTo("Ana");
    }

    @Test
    void rejectsBlankName() {
        assertThatThrownBy(() -> service.update(user, new UserProfileService.ProfileRequest("   ", null)))
                .hasMessage("Informe seu nome");
        verify(userRepository, never()).save(any());
    }
}
