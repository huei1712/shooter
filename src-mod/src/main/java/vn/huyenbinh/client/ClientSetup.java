package vn.huyenbinh.client;

import net.minecraft.client.renderer.entity.NoopRenderer;
import net.minecraft.client.renderer.item.ItemProperties;
import net.minecraft.resources.ResourceLocation;
import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.client.event.EntityRenderersEvent;
import net.minecraftforge.eventbus.api.SubscribeEvent;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.event.lifecycle.FMLClientSetupEvent;
import vn.huyenbinh.HuyenBinh;
import vn.huyenbinh.ModEntities;
import vn.huyenbinh.ModItems;
import vn.huyenbinh.item.BloodBladeItem;
import vn.huyenbinh.item.SoulScytheItem;

@Mod.EventBusSubscriber(modid = HuyenBinh.MODID, bus = Mod.EventBusSubscriber.Bus.MOD, value = Dist.CLIENT)
public final class ClientSetup {

    @SubscribeEvent
    public static void registerRenderers(EntityRenderersEvent.RegisterRenderers event) {
        event.registerEntityRenderer(ModEntities.PHANTOM_ECHO.get(), PhantomEchoRenderer::new);
        event.registerEntityRenderer(ModEntities.CHRONO_ARROW.get(), ChronoArrowRenderer::new);
        event.registerEntityRenderer(ModEntities.THUNDER_SPEAR.get(), ThunderSpearRenderer::new);
        event.registerEntityRenderer(ModEntities.SOUL_WISP.get(), NoopRenderer::new);
    }

    @SubscribeEvent
    public static void clientSetup(FMLClientSetupEvent event) {
        event.enqueueWork(() -> {
            ItemProperties.register(ModItems.CHRONO_BOW.get(), new ResourceLocation("pull"), (stack, level, entity, seed) -> {
                if (entity == null || entity.getUseItem() != stack) return 0.0F;
                return (stack.getUseDuration() - entity.getUseItemRemainingTicks()) / 20.0F;
            });
            ItemProperties.register(ModItems.CHRONO_BOW.get(), new ResourceLocation("pulling"),
                    (stack, level, entity, seed) -> entity != null && entity.isUsingItem() && entity.getUseItem() == stack ? 1.0F : 0.0F);
            ItemProperties.register(ModItems.GRAVITY_HAMMER.get(), new ResourceLocation(HuyenBinh.MODID, "charging"),
                    (stack, level, entity, seed) -> entity != null && entity.isUsingItem() && entity.getUseItem() == stack ? 1.0F : 0.0F);
            ItemProperties.register(ModItems.SOUL_SCYTHE.get(), new ResourceLocation(HuyenBinh.MODID, "souls"),
                    (stack, level, entity, seed) -> SoulScytheItem.getSouls(stack) / (float) SoulScytheItem.MAX_SOULS);
            ItemProperties.register(ModItems.BLOOD_BLADE.get(), new ResourceLocation(HuyenBinh.MODID, "hungry"),
                    (stack, level, entity, seed) -> BloodBladeItem.isHungry(stack) ? 1.0F : 0.0F);
            ItemProperties.register(ModItems.THUNDER_SPEAR.get(), new ResourceLocation("throwing"),
                    (stack, level, entity, seed) -> entity != null && entity.isUsingItem() && entity.getUseItem() == stack ? 1.0F : 0.0F);
        });
    }

    private ClientSetup() {}
}
