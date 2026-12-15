package com.mysticarsenal;

import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;
import com.mysticarsenal.entity.BlackHoleEntity;
import com.mysticarsenal.entity.ChronoArrowEntity;
import com.mysticarsenal.entity.MeteorEntity;
import com.mysticarsenal.entity.PhantomEchoEntity;
import com.mysticarsenal.entity.SoulWispEntity;
import com.mysticarsenal.entity.ThunderSpearEntity;

public final class ModEntities {
    public static final DeferredRegister<EntityType<?>> ENTITIES = DeferredRegister.create(ForgeRegistries.ENTITY_TYPES, MysticArsenal.MODID);

    public static final RegistryObject<EntityType<PhantomEchoEntity>> PHANTOM_ECHO = ENTITIES.register("phantom_echo",
            () -> EntityType.Builder.<PhantomEchoEntity>of(PhantomEchoEntity::new, MobCategory.MISC)
                    .sized(0.6F, 1.8F).clientTrackingRange(8).updateInterval(2).noSave().fireImmune()
                    .build("phantom_echo"));

    public static final RegistryObject<EntityType<ChronoArrowEntity>> CHRONO_ARROW = ENTITIES.register("chrono_arrow",
            () -> EntityType.Builder.<ChronoArrowEntity>of(ChronoArrowEntity::new, MobCategory.MISC)
                    .sized(0.5F, 0.5F).clientTrackingRange(6).updateInterval(1)
                    .build("chrono_arrow"));

    public static final RegistryObject<EntityType<ThunderSpearEntity>> THUNDER_SPEAR = ENTITIES.register("thunder_spear",
            () -> EntityType.Builder.<ThunderSpearEntity>of(ThunderSpearEntity::new, MobCategory.MISC)
                    .sized(0.5F, 0.5F).clientTrackingRange(6).updateInterval(1)
                    .build("thunder_spear"));

    public static final RegistryObject<EntityType<SoulWispEntity>> SOUL_WISP = ENTITIES.register("soul_wisp",
            () -> EntityType.Builder.<SoulWispEntity>of(SoulWispEntity::new, MobCategory.MISC)
                    .sized(0.3F, 0.3F).clientTrackingRange(6).updateInterval(1).noSave()
                    .build("soul_wisp"));

    public static final RegistryObject<EntityType<BlackHoleEntity>> BLACK_HOLE = ENTITIES.register("black_hole",
            () -> EntityType.Builder.<BlackHoleEntity>of(BlackHoleEntity::new, MobCategory.MISC)
                    .sized(1.0F, 1.0F).clientTrackingRange(10).updateInterval(5).noSave().fireImmune()
                    .build("black_hole"));

    public static final RegistryObject<EntityType<MeteorEntity>> METEOR = ENTITIES.register("meteor",
            () -> EntityType.Builder.<MeteorEntity>of(MeteorEntity::new, MobCategory.MISC)
                    .sized(0.9F, 0.9F).clientTrackingRange(10).updateInterval(1).noSave().fireImmune()
                    .build("meteor"));

    private ModEntities() {}
}
