plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.navofficer.pro"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.navofficer.pro"
        minSdk = 23
        targetSdk = 35
        versionCode = 14
        versionName = "7.5.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}
