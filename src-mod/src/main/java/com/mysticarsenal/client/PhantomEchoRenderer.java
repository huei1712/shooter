package com.mysticarsenal.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.math.Axis;
import net.minecraft.client.Minecraft;
import net.minecraft.client.model.PlayerModel;
import net.minecraft.client.model.geom.ModelLayers;
import net.minecraft.client.player.AbstractClientPlayer;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.client.resources.DefaultPlayerSkin;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.util.Mth;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemDisplayContext;
import net.minecraft.world.item.ItemStack;
import com.mysticarsenal.entity.PhantomEchoEntity;

import java.util.UUID;

/** Ve bong ma bang skin cua chinh nguoi choi, trong suot va nhuom tim. */
public class PhantomEchoRenderer extends EntityRenderer<PhantomEchoEntity> {
    private static final int FULL_BRIGHT = 0xF000F0;
    private final PlayerModel<LivingEntity> wide;
    private final PlayerModel<LivingEntity> slim;

    public PhantomEchoRenderer(EntityRendererProvider.Context ctx) {
        super(ctx);
        this.wide = new PlayerModel<>(ctx.bakeLayer(ModelLayers.PLAYER), false);
        this.slim = new PlayerModel<>(ctx.bakeLayer(ModelLayers.PLAYER_SLIM), true);
        this.shadowRadius = 0.0F;
    }

    @Override
    public void render(PhantomEchoEntity echo, float yaw, float partialTick, PoseStack pose, MultiBufferSource buffers, int light) {
        float alpha = echo.getAlpha(partialTick);
        if (alpha <= 0.01F) return;

        ResourceLocation skin = getTextureLocation(echo);
        boolean slimArms = false;
        UUID id = echo.getOwnerId();
        if (id != null) {
            Player p = echo.level().getPlayerByUUID(id);
            if (p instanceof AbstractClientPlayer cp) slimArms = "slim".equals(cp.getModelName());
            else slimArms = "slim".equals(DefaultPlayerSkin.getSkinModelName(id));
        }
        PlayerModel<LivingEntity> model = slimArms ? slim : wide;

        float bodyYaw = Mth.rotLerp(partialTick, echo.yRotO, echo.getYRot());
        float swing = echo.getSwing(partialTick);
        float bob = Mth.sin((echo.tickCount + partialTick) * 0.12F) * 0.04F;

        pose.pushPose();
        pose.translate(0, 0.08 + bob, 0);
        pose.mulPose(Axis.YP.rotationDegrees(180.0F - bodyYaw));
        pose.scale(-0.9375F, -0.9375F, 0.9375F);
        pose.translate(0.0F, -1.501F, 0.0F);

        resetPose(model);
        // Tu the: tay phai cam kiem, gio len roi chem xuong
        model.rightArm.xRot = -0.5F - swing * 1.9F;
        model.rightArm.zRot = 0.1F;
        model.rightArm.yRot = -0.25F * swing;
        model.leftArm.xRot = -0.2F;
        model.leftArm.zRot = -0.15F;
        model.body.yRot = swing * 0.25F;
        model.head.xRot = 0.1F;
        model.leftLeg.xRot = 0.25F;
        model.rightLeg.xRot = -0.25F;
        copyOverlays(model);

        // Nhuom tim, trong suot
        model.renderToBuffer(pose, buffers.getBuffer(RenderType.entityTranslucent(skin)), FULL_BRIGHT,
                OverlayTexture.NO_OVERLAY, 0.62F, 0.45F, 1.0F, alpha);

        // Kiem trong tay phai
        ItemStack weapon = echo.getWeapon();
        if (!weapon.isEmpty()) {
            pose.pushPose();
            model.rightArm.translateAndRotate(pose);
            pose.mulPose(Axis.XP.rotationDegrees(-90.0F));
            pose.mulPose(Axis.YP.rotationDegrees(180.0F));
            pose.translate(-1.0F / 16.0F, 0.125F, -0.625F);
            Minecraft.getInstance().getItemRenderer().renderStatic(weapon, ItemDisplayContext.THIRD_PERSON_RIGHT_HAND,
                    FULL_BRIGHT, OverlayTexture.NO_OVERLAY, pose, buffers, echo.level(), echo.getId());
            pose.popPose();
        }
        pose.popPose();
        super.render(echo, yaw, partialTick, pose, buffers, light);
    }

    private static void resetPose(PlayerModel<LivingEntity> m) {
        m.head.resetPose(); m.body.resetPose(); m.rightArm.resetPose(); m.leftArm.resetPose();
        m.rightLeg.resetPose(); m.leftLeg.resetPose();
        m.setAllVisible(true);
        m.crouching = false;
        m.young = false;
        m.riding = false;
        m.attackTime = 0;
    }

    private static void copyOverlays(PlayerModel<LivingEntity> m) {
        m.hat.copyFrom(m.head);
        m.jacket.copyFrom(m.body);
        m.rightSleeve.copyFrom(m.rightArm);
        m.leftSleeve.copyFrom(m.leftArm);
        m.rightPants.copyFrom(m.rightLeg);
        m.leftPants.copyFrom(m.leftLeg);
    }

    @Override
    public ResourceLocation getTextureLocation(PhantomEchoEntity echo) {
        UUID id = echo.getOwnerId();
        if (id == null) return DefaultPlayerSkin.getDefaultSkin();
        Player p = echo.level().getPlayerByUUID(id);
        if (p instanceof AbstractClientPlayer cp) return cp.getSkinTextureLocation();
        return DefaultPlayerSkin.getDefaultSkin(id);
    }
}
