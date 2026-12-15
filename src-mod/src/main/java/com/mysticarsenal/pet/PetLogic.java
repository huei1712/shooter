package com.mysticarsenal.pet;

import com.mysticarsenal.awaken.Skills;
import net.minecraft.nbt.CompoundTag;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.Mob;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;

import javax.annotation.Nullable;
import java.util.EnumSet;
import java.util.UUID;

@net.minecraftforge.fml.common.Mod.EventBusSubscriber(modid = com.mysticarsenal.MysticArsenal.MODID)
public final class PetLogic {

    @Nullable
    public static Player owner(Mob pet) {
        UUID id = ((ElementPet) pet).getOwnerId();
        return id == null ? null : pet.level().getPlayerByUUID(id);
    }

    /** Ke dich cua chu: ke vua danh chu, hoac ke chu vua danh (trong 10 giay). */
    @Nullable
    public static LivingEntity pickTarget(Mob pet, Player owner) {
        LivingEntity a = owner.getLastHurtByMob();
        if (a != null && a.isAlive() && a != pet && !(a instanceof ElementPet) && a.distanceToSqr(owner) < 20 * 20
                && owner.tickCount - owner.getLastHurtByMobTimestamp() < 200) return a;
        LivingEntity b = owner.getLastHurtMob();
        if (b != null && b.isAlive() && b != pet && !(b instanceof ElementPet) && !(b instanceof Player) && b.distanceToSqr(owner) < 20 * 20
                && owner.tickCount - owner.getLastHurtMobTimestamp() < 200) return b;
        LivingEntity cur = pet.getTarget();
        if (cur != null && cur.isAlive() && Skills.isEnemy(owner, cur) && cur.distanceToSqr(owner) < 24 * 24) return cur;
        // Quai dang nham vao chu
        return pet.level().getEntitiesOfClass(Mob.class, owner.getBoundingBox().inflate(12),
                        m -> m.isAlive() && m.getTarget() == owner && !(m instanceof ElementPet))
                .stream().min(java.util.Comparator.comparingDouble(m -> m.distanceToSqr(owner))).orElse(null);
    }

    /** Ghi nho ke chu vua gay sat thuong (ke ca bang chieu) de thu cung xong vao. */
    @net.minecraftforge.eventbus.api.SubscribeEvent
    public static void onHurt(net.minecraftforge.event.entity.living.LivingHurtEvent event) {
        if (event.getSource().getEntity() instanceof Player p && event.getEntity() != p && !(event.getEntity() instanceof ElementPet)) {
            p.setLastHurtMob(event.getEntity());
        }
    }

    /** Thu cung khong nhan sat thuong tu chu. */
    public static boolean fromOwner(Mob pet, DamageSource source) {
        UUID id = ((ElementPet) pet).getOwnerId();
        return id != null && source.getEntity() instanceof Player p && p.getUUID().equals(id);
    }

    public static void save(ElementPet pet, CompoundTag tag) {
        if (pet.getOwnerId() != null) tag.putUUID("MysticOwner", pet.getOwnerId());
    }

    public static void load(ElementPet pet, CompoundTag tag) {
        if (tag.hasUUID("MysticOwner")) pet.setOwnerId(tag.getUUID("MysticOwner"));
    }

    public static void dropStone(Mob pet, Item stone) {
        pet.spawnAtLocation(new ItemStack(stone));
    }

    /** Chon muc tieu cho thu cung (dung trong targetSelector). */
    public static class TargetGoal extends Goal {
        private final Mob pet;

        public TargetGoal(Mob pet) {
            this.pet = pet;
            this.setFlags(EnumSet.of(Flag.TARGET));
        }

        @Override
        public boolean canUse() {
            Player o = owner(pet);
            if (o == null) return false;
            LivingEntity t = pickTarget(pet, o);
            if (t != pet.getTarget()) pet.setTarget(t);
            return false;
        }
    }

    /** Di theo chu khi khong danh nhau; qua xa thi dich chuyen toi canh chu. */
    public static class FollowGoal extends Goal {
        private final Mob pet;
        private final double speed;

        public FollowGoal(Mob pet, double speed) {
            this.pet = pet;
            this.speed = speed;
            this.setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
        }

        @Override
        public boolean canUse() {
            Player o = owner(pet);
            return o != null && pet.getTarget() == null && pet.distanceToSqr(o) > 16;
        }

        @Override
        public boolean canContinueToUse() {
            Player o = owner(pet);
            return o != null && pet.getTarget() == null && pet.distanceToSqr(o) > 6;
        }

        @Override
        public void tick() {
            Player o = owner(pet);
            if (o == null) return;
            pet.getLookControl().setLookAt(o, 10, pet.getMaxHeadXRot());
            if (pet.distanceToSqr(o) > 24 * 24) {
                pet.teleportTo(o.getX() + pet.getRandom().nextInt(3) - 1, o.getY(), o.getZ() + pet.getRandom().nextInt(3) - 1);
                pet.getNavigation().stop();
            } else {
                pet.getNavigation().moveTo(o, speed);
            }
        }

        @Override
        public void stop() {
            pet.getNavigation().stop();
        }
    }

    private PetLogic() {}
}
