package com.mysticarsenal.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import net.minecraft.client.Minecraft;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.renderer.texture.TextureAtlas;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.item.ItemDisplayContext;
import com.mysticarsenal.entity.ThunderSpearEntity;

/** Ve giao dang bay bang chinh model vat pham, xoay theo huong bay. */
public class ThunderSpearRenderer extends EntityRenderer<ThunderSpearEntity> {
    public ThunderSpearRenderer(EntityRendererProvider.Context ctx) {
        super(ctx);
    }

    @Override
    public void render(ThunderSpearEntity spear, float yaw, float partialTick, PoseStack pose, MultiBufferSource buffers, int light) {
        // Giong vat pham nem cua vanilla: khong ve 2 tick dau khi con sat camera
        if (spear.tickCount < 2 && this.entityRenderDispatcher.camera.getEntity().distanceToSqr(spear) < 12.25) {
            return;
        }
        pose.pushPose();
        pose.mulPose(Axis.YP.rotationDegrees(Mth.lerp(partialTick, spear.yRotO, spear.getYRot()) - 90.0F));
        pose.mulPose(Axis.ZP.rotationDegrees(Mth.lerp(partialTick, spear.xRotO, spear.getXRot()) - 90.0F));
        pose.scale(0.65F, 0.65F, 0.65F);
        Minecraft.getInstance().getItemRenderer().renderStatic(spear.getSpearItem(), ItemDisplayContext.NONE,
                light, OverlayTexture.NO_OVERLAY, pose, buffers, spear.level(), spear.getId());
        pose.popPose();
        super.render(spear, yaw, partialTick, pose, buffers, light);
    }

    @SuppressWarnings("deprecation")
    @Override
    public ResourceLocation getTextureLocation(ThunderSpearEntity spear) {
        return TextureAtlas.LOCATION_BLOCKS;
    }
}
