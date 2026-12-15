package com.mysticarsenal.item;

import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.ProjectileUtil;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.EntityHitResult;
import net.minecraft.world.phys.Vec3;

/** Tim diem nguoi choi dang nham toi (khoi hoac sinh vat). */
public final class AimUtil {
    public static Vec3 aimPoint(Level level, Player player, double range) {
        Vec3 eye = player.getEyePosition();
        Vec3 look = player.getViewVector(1.0F);
        Vec3 end = eye.add(look.scale(range));
        BlockHitResult block = level.clip(new ClipContext(eye, end, ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, player));
        Vec3 hit = block.getLocation();
        EntityHitResult entity = ProjectileUtil.getEntityHitResult(level, player, eye, hit,
                player.getBoundingBox().expandTowards(look.scale(range)).inflate(1.0),
                e -> !e.isSpectator() && e.isPickable() && e instanceof net.minecraft.world.entity.LivingEntity);
        if (entity != null) {
            hit = entity.getEntity().position();
        }
        return hit;
    }

    private AimUtil() {}
}
