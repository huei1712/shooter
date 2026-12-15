package com.mysticarsenal;

import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;
import com.mysticarsenal.boss.FireBoss;
import com.mysticarsenal.boss.IceBoss;
import com.mysticarsenal.boss.NatureBoss;
import com.mysticarsenal.entity.BlackHoleEntity;
import com.mysticarsenal.entity.IceArrowEntity;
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

    public static final RegistryObject<EntityType<IceArrowEntity>> ICE_ARROW = ENTITIES.register("ice_arrow",
            () -> EntityType.Builder.<IceArrowEntity>of(IceArrowEntity::new, MobCategory.MISC)
                    .sized(0.5F, 0.5F).clientTrackingRange(6).updateInterval(1).build("ice_arrow"));

    public static final RegistryObject<EntityType<FireBoss>> FIRE_BOSS = ENTITIES.register("fire_boss",
            () -> EntityType.Builder.<FireBoss>of(FireBoss::new, MobCategory.MONSTER)
                    .sized(1.3F, 3.6F).fireImmune().clientTrackingRange(12).build("fire_boss"));

    public static final RegistryObject<EntityType<IceBoss>> ICE_BOSS = ENTITIES.register("ice_boss",
            () -> EntityType.Builder.<IceBoss>of(IceBoss::new, MobCategory.MONSTER)
                    .sized(1.3F, 4.2F).immuneTo(net.minecraft.world.level.block.Blocks.POWDER_SNOW).clientTrackingRange(12).build("ice_boss"));

    public static final RegistryObject<EntityType<NatureBoss>> NATURE_BOSS = ENTITIES.register("nature_boss",
            () -> EntityType.Builder.<NatureBoss>of(NatureBoss::new, MobCategory.MONSTER)
                    .sized(2.0F, 3.8F).clientTrackingRange(12).build("nature_boss"));

    public static final RegistryObject<EntityType<com.mysticarsenal.pet.FireImp>> FIRE_IMP = ENTITIES.register("fire_imp",
            () -> EntityType.Builder.<com.mysticarsenal.pet.FireImp>of(com.mysticarsenal.pet.FireImp::new, MobCategory.MISC)
                    .sized(0.5F, 0.9F).fireImmune().clientTrackingRange(8).build("fire_imp"));
    public static final RegistryObject<EntityType<com.mysticarsenal.pet.FrostFox>> FROST_FOX = ENTITIES.register("frost_fox",
            () -> EntityType.Builder.<com.mysticarsenal.pet.FrostFox>of(com.mysticarsenal.pet.FrostFox::new, MobCategory.MISC)
                    .sized(0.6F, 0.7F).immuneTo(net.minecraft.world.level.block.Blocks.POWDER_SNOW).clientTrackingRange(8).build("frost_fox"));
    public static final RegistryObject<EntityType<com.mysticarsenal.pet.SpiritBee>> SPIRIT_BEE = ENTITIES.register("spirit_bee",
            () -> EntityType.Builder.<com.mysticarsenal.pet.SpiritBee>of(com.mysticarsenal.pet.SpiritBee::new, MobCategory.MISC)
                    .sized(0.7F, 0.6F).clientTrackingRange(8).build("spirit_bee"));

    private ModEntities() {}
}
