package vn.huyenbinh;

import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;
import vn.huyenbinh.entity.ChronoArrowEntity;
import vn.huyenbinh.entity.PhantomEchoEntity;

public final class ModEntities {
    public static final DeferredRegister<EntityType<?>> ENTITIES = DeferredRegister.create(ForgeRegistries.ENTITY_TYPES, HuyenBinh.MODID);

    public static final RegistryObject<EntityType<PhantomEchoEntity>> PHANTOM_ECHO = ENTITIES.register("phantom_echo",
            () -> EntityType.Builder.<PhantomEchoEntity>of(PhantomEchoEntity::new, MobCategory.MISC)
                    .sized(0.6F, 1.8F).clientTrackingRange(8).updateInterval(2).noSave().fireImmune()
                    .build("phantom_echo"));

    public static final RegistryObject<EntityType<ChronoArrowEntity>> CHRONO_ARROW = ENTITIES.register("chrono_arrow",
            () -> EntityType.Builder.<ChronoArrowEntity>of(ChronoArrowEntity::new, MobCategory.MISC)
                    .sized(0.5F, 0.5F).clientTrackingRange(6).updateInterval(1)
                    .build("chrono_arrow"));

    private ModEntities() {}
}
