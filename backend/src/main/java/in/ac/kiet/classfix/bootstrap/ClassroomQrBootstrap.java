package in.ac.kiet.classfix.bootstrap;

import in.ac.kiet.classfix.service.AdminClassroomService;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

@Component
@Order(50)
public class ClassroomQrBootstrap implements ApplicationRunner {

    private final AdminClassroomService adminClassroomService;

    public ClassroomQrBootstrap(AdminClassroomService adminClassroomService) {
        this.adminClassroomService = adminClassroomService;
    }

    @Override
    public void run(ApplicationArguments args) {
        adminClassroomService.ensureQrForAllClassrooms();
    }
}
