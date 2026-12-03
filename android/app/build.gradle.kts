plugins {
    id("com.android.application")
    id("dev.flutter.flutter-gradle-plugin")
}

val websiteDist = providers.gradleProperty("websiteDist")
val websiteAssets = layout.buildDirectory.dir("generated/websiteAssets")
val stageWebsite = tasks.register<Exec>("stageWebsite") {
    inputs.dir(websiteDist.map { rootProject.file(it) })
    inputs.file(rootProject.file("../scripts/stage_website.py"))
    outputs.dir(websiteAssets)
    doFirst {
        val source = websiteDist.orNull ?: throw GradleException("Pass -PwebsiteDist=/path/to/website/dist")
        commandLine("python3", rootProject.file("../scripts/stage_website.py"),
            rootProject.file(source), websiteAssets.get().asFile)
    }
}

android {
    namespace = "site.ihatetool.ihatetool"
    compileSdk = 36

    defaultConfig {
        applicationId = "site.ihatetool.ihatetool"
        minSdk = 24
        targetSdk = 36
        versionCode = flutter.versionCode
        versionName = flutter.versionName
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            if (providers.gradleProperty("previewSigning").orNull == "true") {
                signingConfig = signingConfigs.getByName("debug")
            }
        }
    }

    sourceSets.getByName("main").assets.srcDir(websiteAssets.get().asFile)
}

flutter { source = "../.." }

tasks.named("preBuild") { dependsOn(stageWebsite) }

dependencies {
    implementation("androidx.webkit:webkit:1.14.0")
    implementation("androidx.core:core:1.16.0")
}
