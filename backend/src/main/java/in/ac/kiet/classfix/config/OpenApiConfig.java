package in.ac.kiet.classfix.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class OpenApiConfig {

    @Bean
    OpenAPI classFixOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("ClassFix API")
                        .version("v1")
                        .description(
                                "Classroom maintenance API for KIET Deemed to be University. "
                                        + "Authentication is not implemented in this foundation phase."));
    }
}
