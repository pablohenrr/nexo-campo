package com.nexocampo.modules.identity;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Dados pessoais do próprio usuário. O e-mail identifica a conta (login por senha e Google), por isso
 * só é exibido; nome e telefone podem ser alterados.
 */
@Service
public class UserProfileService {

    private final PhoneNumberService phoneNumberService;
    private final UserRepository userRepository;

    public UserProfileService(PhoneNumberService phoneNumberService, UserRepository userRepository) {
        this.phoneNumberService = phoneNumberService;
        this.userRepository = userRepository;
    }

    @Transactional(readOnly = true)
    public ProfileResponse get(User user) {
        return toResponse(user);
    }

    @Transactional
    public ProfileResponse update(User user, ProfileRequest request) {
        String name = request.nome().strip();
        if (name.isEmpty()) {
            throw new IllegalArgumentException("Informe seu nome");
        }
        // Mantém a preferência de SMS já gravada: um telefone apagado não pode deixar SMS ativo sem número.
        String phone = phoneNumberService.normalizeForSms(request.telefone(), user.isSmsNotificationsEnabled());
        user.setName(name);
        user.setPhoneNumber(phone);
        return toResponse(userRepository.save(user));
    }

    private ProfileResponse toResponse(User user) {
        return new ProfileResponse(
                user.getId(),
                user.getName(),
                user.getEmail(),
                user.getPhoneNumber(),
                user.getRole(),
                user.getGoogleSubject() != null);
    }

    public record ProfileRequest(@NotBlank @Size(max = 120) String nome, @Size(max = 40) String telefone) {}

    public record ProfileResponse(
            UUID id, String nome, String email, String telefone, Role perfil, boolean contaGoogle) {}
}
