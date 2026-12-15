package com.mysticarsenal.client;

import com.mojang.blaze3d.vertex.PoseStack;
import com.mojang.blaze3d.vertex.VertexConsumer;
import com.mojang.math.Axis;
import com.mysticarsenal.MysticArsenal;
import com.mysticarsenal.entity.BlackHoleEntity;
import net.minecraft.client.renderer.MultiBufferSource;
import net.minecraft.client.renderer.RenderType;
import net.minecraft.client.renderer.entity.EntityRenderer;
import net.minecraft.client.renderer.entity.EntityRendererProvider;
import net.minecraft.client.renderer.texture.OverlayTexture;
import net.minecraft.resources.ResourceLocation;
import org.joml.Matrix3f;
import org.joml.Matrix4f;

/** Ve loi ho den: mot khoi den dac, mot vo tim trong suot xoay nguoc chieu. */
public class BlackHoleRenderer extends EntityRenderer<BlackHoleEntity> {
    private static final ResourceLocation CORE = new ResourceLocation(MysticArsenal.MODID, "textures/entity/black_hole_core.png");
    private static final ResourceLocation SHELL = new ResourceLocation(MysticArsenal.MODID, "textures/entity/black_hole_shell.png");
    private static final int FULL_BRIGHT = 0xF000F0;

    public BlackHoleRenderer(EntityRendererProvider.Context ctx) {
        super(ctx);
    }

    @Override
    public void render(BlackHoleEntity hole, float yaw, float pt, PoseStack pose, MultiBufferSource buffers, int light) {
        float size = hole.getSize(pt);
        float t = hole.tickCount + pt;
        pose.pushPose();
        pose.scale(size, size, size);

        pose.pushPose();
        pose.mulPose(Axis.YP.rotationDegrees(t * 9));
        pose.mulPose(Axis.XP.rotationDegrees(t * 5));
        cube(pose, buffers.getBuffer(RenderType.entityCutout(CORE)), 0.75F, 1F);
        pose.popPose();

        pose.pushPose();
        pose.mulPose(Axis.YP.rotationDegrees(-t * 6));
        pose.mulPose(Axis.ZP.rotationDegrees(t * 4 + 45));
        cube(pose, buffers.getBuffer(RenderType.entityTranslucent(SHELL)), 1.25F, 0.55F);
        pose.popPose();

        pose.pushPose();
        pose.mulPose(Axis.XP.rotationDegrees(t * 3 + 30));
        pose.mulPose(Axis.YP.rotationDegrees(t * 7));
        cube(pose, buffers.getBuffer(RenderType.entityTranslucent(SHELL)), 1.6F, 0.25F);
        pose.popPose();

        pose.popPose();
        super.render(hole, yaw, pt, pose, buffers, light);
    }

    private static void cube(PoseStack pose, VertexConsumer vc, float half, float alpha) {
        Matrix4f m = pose.last().pose();
        Matrix3f n = pose.last().normal();
        float h = half;
        // 6 mat: (nx,ny,nz) va 4 dinh
        float[][] faces = {
                {0, 0, 1, -h, -h, h, h, -h, h, h, h, h, -h, h, h},
                {0, 0, -1, h, -h, -h, -h, -h, -h, -h, h, -h, h, h, -h},
                {1, 0, 0, h, -h, h, h, -h, -h, h, h, -h, h, h, h},
                {-1, 0, 0, -h, -h, -h, -h, -h, h, -h, h, h, -h, h, -h},
                {0, 1, 0, -h, h, h, h, h, h, h, h, -h, -h, h, -h},
                {0, -1, 0, -h, -h, -h, h, -h, -h, h, -h, h, -h, -h, h},
        };
        float[][] uv = {{0, 1}, {1, 1}, {1, 0}, {0, 0}};
        for (float[] f : faces) {
            for (int i = 0; i < 4; i++) {
                vc.vertex(m, f[3 + i * 3], f[4 + i * 3], f[5 + i * 3]).color(1F, 1F, 1F, alpha)
                        .uv(uv[i][0], uv[i][1]).overlayCoords(OverlayTexture.NO_OVERLAY).uv2(FULL_BRIGHT)
                        .normal(n, f[0], f[1], f[2]).endVertex();
            }
        }
    }

    @Override
    public ResourceLocation getTextureLocation(BlackHoleEntity hole) {
        return CORE;
    }
}
