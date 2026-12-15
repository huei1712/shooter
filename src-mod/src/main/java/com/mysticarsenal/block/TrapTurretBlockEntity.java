package com.mysticarsenal.block;

import com.mysticarsenal.Element;
import com.mysticarsenal.ModBlocks;
import com.mysticarsenal.ModEntities;
import com.mysticarsenal.entity.IceArrowEntity;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.particles.ParticleTypes;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.sounds.SoundSource;
import net.minecraft.world.effect.MobEffectInstance;
import net.minecraft.world.effect.MobEffects;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.entity.projectile.AbstractArrow;
import net.minecraft.world.entity.projectile.Arrow;
import net.minecraft.world.entity.projectile.Projectile;
import net.minecraft.world.entity.projectile.SmallFireball;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.entity.BlockEntity;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.phys.AABB;
import net.minecraft.world.phys.Vec3;

import java.util.List;

public class TrapTurretBlockEntity extends BlockEntity {
    private int cooldown;

    public TrapTurretBlockEntity(BlockPos pos, BlockState state) {
        super(ModBlocks.TURRET_BE.get(), pos, state);
    }

    public static void serverTick(Level level, BlockPos pos, BlockState state, TrapTurretBlockEntity be) {
        if (be.cooldown > 0) {
            be.cooldown--;
            return;
        }
        if (level.getGameTime() % 5 != 0) return;
        Direction dir = state.getValue(TrapTurretBlock.FACING);
        Vec3 front = Vec3.atCenterOf(pos).add(dir.getStepX() * 0.7, 0, dir.getStepZ() * 0.7);
        AABB zone = new AABB(pos).expandTowards(dir.getStepX() * 10, 0, dir.getStepZ() * 10)
                .inflate(dir.getAxis() == Direction.Axis.X ? 0 : 1.5, 1.5, dir.getAxis() == Direction.Axis.Z ? 0 : 1.5);
        List<Player> players = level.getEntitiesOfClass(Player.class, zone, p -> p.isAlive() && !p.isCreative() && !p.isSpectator());
        if (players.isEmpty()) return;
        Player target = players.get(0);
        Vec3 aim = target.getBoundingBox().getCenter().subtract(front).normalize();
        Element element = state.getValue(TrapTurretBlock.ELEMENT);
        Projectile shot;
        switch (element) {
            case FIRE -> shot = new SmallFireball(level, front.x, front.y, front.z, aim.x, aim.y, aim.z);
            case FROST -> {
                IceArrowEntity a = new IceArrowEntity(ModEntities.ICE_ARROW.get(), level);
                a.setPos(front);
                a.shoot(aim.x, aim.y, aim.z, 1.8F, 2.0F);
                a.setBaseDamage(3.0);
                a.setNova(2.0F, 4.0F);
                a.pickup = AbstractArrow.Pickup.DISALLOWED;
                shot = a;
            }
            default -> {
                Arrow a = new Arrow(level, front.x, front.y, front.z);
                a.shoot(aim.x, aim.y, aim.z, 1.8F, 2.0F);
                a.addEffect(new MobEffectInstance(MobEffects.POISON, 100, 0));
                a.pickup = AbstractArrow.Pickup.DISALLOWED;
                shot = a;
            }
        }
        level.addFreshEntity(shot);
        ((ServerLevel) level).sendParticles(ParticleTypes.SMOKE, front.x, front.y, front.z, 4, 0.1, 0.1, 0.1, 0.01);
        level.playSound(null, pos, element == Element.FIRE ? SoundEvents.BLAZE_SHOOT : SoundEvents.DISPENSER_LAUNCH, SoundSource.BLOCKS, 1.0F, 1.0F);
        be.cooldown = 30;
    }
}
